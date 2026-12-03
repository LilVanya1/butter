/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { planAuto } from '../../src/sim/production/auto';
import { startDesign, releaseProduct } from '../../src/sim/projects/actions';
import { deserialize, repairProductFlags, step } from '../../src/sim';
import { canSellRetail, badges } from '../../src/sim/products/actions';

const load = () => deserialize(readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8')) as any;

describe('contract warehouse stock', () => {
  it('ships remaining units from existing stock in one day and then asks for 0 lines', () => {
    const S = load();
    const c = S.contracts.active.find((x: any) => x.status === 'active' && x.productId !== undefined);
    const P = S.products.find((p: any) => p.id === c.productId);
    c.kind = 'fixed';
    c.unitsTotal = 5000;
    c.unitsDelivered = 0;
    c.durationDays = 1460;
    c.endDay = S.day + 1460;
    P.status = 'contract';
    P.stock = 12000;
    P.lines = 0;
    c.lines = 0;
    const plans = planAuto(S, 20, () => 0);
    expect(plans.find((x) => x.p.id === P.id)!.auto).toBe(0);
    const stockBefore = P.stock;
    step(S, 1);
    expect(c.unitsDelivered).toBeCloseTo(5000, 3);
    // 5000 left the warehouse for the contract; any further drop is leftover retail sales after the deal closed.
    expect(P.stock).toBeLessThanOrEqual(stockBefore - 5000 + 1);
    expect(S.contracts.active.some((x: any) => x.id === c.id && x.status === 'active')).toBe(false);
    expect(P.status).toBe('sale');
    expect(canSellRetail(S, P)).toBe(true);
  });

  it('a derivative of a contract-bound chip launches as a normal retail SKU and does not steal the contract', () => {
    const S = load();
    const c = S.contracts.active.find((x: any) => x.status === 'active' && x.productId !== undefined);
    const parent = S.products.find((p: any) => p.id === c.productId);
    parent.status = 'contract';
    parent.contractId = c.id;
    const spec = { ...parent.spec, base: parent.id, name: 'NOVA-20' };
    const d = startDesign(S, spec);
    expect(d.ok).toBe(true);
    expect(d.project!.contractId).toBeUndefined();
    releaseProduct(S, d.project!);
    const child = S.products.find((p: any) => p.name === 'NOVA-20')!;
    expect(child.status).toBe('sale');
    expect(child.contractId).toBeUndefined();
    expect(child.sold).toBe(0);
    expect(child.peakShare).toBe(0);
    expect(c.productId).toBe(parent.id);
    expect(badges(S, child).some((b) => b.startsWith('contract'))).toBe(false);
    expect(badges(S, parent)).toContain('contract_retail');
  });

  it('exclusive leftover stays off the shelf until the player releases it', () => {
    const S = load();
    const c = S.contracts.active.find((x: any) => x.status === 'active' && x.productId !== undefined);
    const P = S.products.find((p: any) => p.id === c.productId);
    c.kind = 'semi_custom';
    c.unitsTotal = 1000;
    c.unitsDelivered = 0;
    P.status = 'contract';
    P.stock = 5000;
    P.lines = 0;
    c.lines = 0;
    step(S, 1);
    expect(P.status).toBe('disc');
    expect(P.retailHold).toBe(true);
    expect(canSellRetail(S, P)).toBe(false);
    const stock = P.stock;
    step(S, 5);
    expect(P.stock).toBeCloseTo(stock, 3);
  });

  it('migrates a contract flag with no binding back to sale', () => {
    const S = load();
    const P = S.products.find((p: any) => p.status === 'sale') || S.products[0];
    P.status = 'contract';
    P.contractId = 99999;
    repairProductFlags(S);
    expect(P.status).toBe('sale');
    expect(P.contractId).toBeUndefined();
  });
});
