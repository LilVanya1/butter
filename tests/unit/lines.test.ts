/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dispatch } from '../../src/sim/commands';
import { contractLineInfo, linePool, lineBudget, maxLinesFor, reservedLines } from '../../src/sim/production/alloc';
import { deserialize } from '../../src/sim/save/codec';
import { step } from '../../src/sim/tick/day';

const load = () => deserialize(readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8')) as any;
const ctr = (S: any) => S.contracts.active.filter((c: any) => c.status === 'active' && c.productId !== undefined);

describe('line allocation (one pool)', () => {
  it('contract pin sticks, reads back, and cannot exceed the pool', () => {
    const S = load();
    const [a, b] = ctr(S);
    const pool = linePool(S);
    dispatch(S, { t: 'contractLines', cid: a.id, v: 3 });
    expect(a.lines).toBe(3);
    dispatch(S, { t: 'contractLines', cid: b.id, v: 999 });
    expect(b.lines).toBe(pool - 3);
    expect(reservedLines(S)).toBeLessThanOrEqual(pool);
    expect(maxLinesFor(S, { kind: 'contract', id: a.id })).toBe(pool - b.lines);
    const prod = S.products.find((p: any) => p.status === 'sale');
    dispatch(S, { t: 'lines', pid: prod.id, v: 5 });
    expect(prod.lines).toBe(0);
    dispatch(S, { t: 'contractLines', cid: b.id, v: 0 });
    dispatch(S, { t: 'lines', pid: prod.id, v: 5 });
    expect(prod.lines).toBe(5);
    expect(reservedLines(S)).toBeLessThanOrEqual(pool);
  });

  it('NaN, negative and fractional input never leave a silent bad value', () => {
    const S = load();
    const [a] = ctr(S);
    for (const v of [Number.NaN, -4, 2.6, Infinity]) {
      dispatch(S, { t: 'contractLines', cid: a.id, v } as any);
      expect(Number.isInteger(a.lines)).toBe(true);
      expect(a.lines).toBeGreaterThanOrEqual(0);
      expect(a.lines).toBeLessThanOrEqual(linePool(S));
    }
  });

  it('"needed" covers the quota and production follows the pin', () => {
    const S = load();
    const [a] = ctr(S);
    const info = contractLineInfo(S, a);
    expect(info.needed).toBeGreaterThanOrEqual(1);
    dispatch(S, { t: 'contractLines', cid: a.id, v: info.needed });
    const prod = S.products.find((p: any) => p.id === a.productId);
    step(S, 1);
    expect(prod.prodLines).toBeGreaterThanOrEqual(info.needed - 1e-9);
    expect(contractLineInfo(S, a).supply).toBeGreaterThan(0);
    const tot = S.products.reduce((s: number, p: any) => s + (p.prodLines || 0), 0);
    expect(tot).toBeLessThanOrEqual(linePool(S) + 1e-6);
    expect(lineBudget(S).reserved).toBeLessThanOrEqual(linePool(S));
  });

  it('a pin is a floor for the build rate (auto may add more); a shrunken pool scales pins down, never over the pool', () => {
    const S = load();
    const [a] = ctr(S);
    const prod = S.products.find((p: any) => p.id === a.productId);
    dispatch(S, { t: 'contractLines', cid: a.id, v: 1 });
    step(S, 1);
    const _low = prod.prodLines;
    dispatch(S, { t: 'contractLines', cid: a.id, v: 9 });
    step(S, 1);
    expect(prod.prodLines).toBeGreaterThanOrEqual(9);
    S.foundry.leasedOutLines = Math.max(0, S.fab.lines - 4);
    step(S, 1);
    const tot = S.products.reduce((s: number, p: any) => s + (p.prodLines || 0), 0);
    expect(tot).toBeLessThanOrEqual(linePool(S) + 1e-6);
    expect(Number.isFinite(tot)).toBe(true);
  });

  it('contracts on one chip split its stock by remaining units', () => {
    const S = load();
    const [a, b] = ctr(S);
    b.productId = a.productId;
    const prod = S.products.find((p: any) => p.id === a.productId);
    const ra = a.unitsTotal - a.unitsDelivered, rb = b.unitsTotal - b.unitsDelivered;
    prod.stock = (ra + rb) / 2;
    prod.status = 'contract';
    const da = a.unitsDelivered, db = b.unitsDelivered;
    S.fab.lines = 0; // no new production this day
    step(S, 1);
    const sa = a.unitsDelivered - da, sb = b.unitsDelivered - db;
    expect(sa / sb).toBeCloseTo(ra / rb, 1);
  });
});
