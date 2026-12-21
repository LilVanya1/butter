/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { overheadDay } from '../../src/sim/economy/books';
import { lineEconomics, planAuto } from '../../src/sim/production/auto';
import { perLineGood } from '../../src/sim/production/alloc';
import { deserialize } from '../../src/sim/save/codec';
import { newGame } from '../../src/sim/tick/new-game';

const load = () => deserialize(readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8')) as any;

/** Two chips: P serves contract C (retail margin 0), Q is retail-only. Everything else is closed. */
function scene(contractUnitPrice: number, qPrice: number, must = false, qLines = 0.4) {
  const S = load();
  const c = S.contracts.active.find((x: any) => x.status === 'active' && x.productId !== undefined);
  const P = S.products.find((p: any) => p.id === c.productId);
  const Q = S.products.find((p: any) => p.status === 'sale' && p.id !== P.id);
  S.products.forEach((p: any) => { if (p !== P && p !== Q && (p.status === 'sale' || p.status === 'contract')) p.status = 'disc'; });
  S.contracts.active = [c];
  P.status = 'contract';
  P.lines = 0; Q.lines = 0; c.lines = 0;
  P.stock = 0; Q.stock = 0;
  P.unitCost = 10; Q.unitCost = 10; P.yield = 0.5; Q.yield = 0.5; P.dpw = 100; Q.dpw = 100; // 100 units/day per line? perLine = 2*100*0.5
  Q.price = qPrice; Q.avgSales = perLineGood(Q) * qLines;
  c.unitPrice = contractUnitPrice; c.unitsTotal = 1e9; c.durationDays = 1e6; c.kind = 'fixed'; c.strictSla = false; c.unitsDelivered = 0;
  c.signedDay = S.day - (must ? 1000 : 0);
  if (must) { c.unitsTotal = 1000000; c.durationDays = 2000; c.unitsDelivered = 0; }
  // T-30: a contract less than a day ahead counts as overdue (it is behind by tonight unless it runs), so the
  // retail-vs-contract margin cases start 5 days ahead, inside the AHEAD_SLACK_DAYS window
  else c.unitsDelivered = (c.unitsTotal / c.durationDays) * 5;
  return { S, c, P, Q };
}

describe('profit line allocator', () => {
  function retail() {
    const { S, P, Q } = scene(0, 40);
    S.setup = newGame({ seed: 777 }).setup;
    S.contracts.active = [];
    S.products = [P, Q];
    S.x86 = undefined;
    Object.assign(P, { status: 'sale', dpw: 10, price: 110, avgSales: 1e7 });
    Q.avgSales = 1e7;
    return { S, P, Q };
  }

  it.each([999, 1000, 1001, 1250, 1250.25])('assigns the full %i-line pool by return per line', free => {
    const { S } = retail();
    expect(planAuto(S, free, () => 0).map(p => p.auto)).toEqual([0, free]);
  });

  it('caps returns at remaining demand and breaks ties in stable order', () => {
    const { S, P, Q } = retail();
    Object.assign(P, { dpw: Q.dpw, price: Q.price });
    expect(planAuto(S, 0.25, () => 0).map(p => p.auto)).toEqual([0.25, 0]);
    Object.assign(P, { price: 150, avgSales: 1 });
    expect(planAuto(S, 0.25, () => 0).map(p => p.auto)).toEqual([0, 0.25]);
  });

  it('charges only the wafer component at the foundry rate', () => {
    const { S, P, Q } = retail();
    S.foundry = { ...newGame({ seed: 52 }).foundry, bizModel: 'fabless' };
    P.waferCost = 25;
    Q.waferCost = 500;
    Q.price = 11;
    const plans = planAuto(S, 1, () => 0);
    expect(plans[1].slices[0].margin).toBeLessThan(0);
    expect(plans.map(p => p.auto)).toEqual([1, 0]);
  });
  it('lines go to the more profitable consumer when the pool is scarce (retail wins)', () => {
    const { S, P, Q } = scene(12, 200, false, 10);
    const plans = planAuto(S, 2, () => 0);
    const get = (id: number) => plans.find((x) => x.p.id === id)!.auto;
    expect(get(Q.id)).toBeGreaterThan(get(P.id));
    expect(get(Q.id)).toBeCloseTo(2, 5);
  });

  it('...and the contract wins when it pays more per unit', () => {
    const { S, P, Q } = scene(300, 40);
    const plans = planAuto(S, 4, () => 0);
    const pa = plans.find((x) => x.p.id === P.id)!.auto, qa = plans.find((x) => x.p.id === Q.id)!.auto;
    expect(pa).toBeGreaterThan(qa * 2); // Q only keeps its shelf-presence floor
    expect(pa + qa).toBeCloseTo(4, 5);
  });

  it('two contracts short of lines: the one closest to falling behind runs first, not the richer one (T-30, chaos s22)', () => {
    const { S, c, P, Q } = scene(300, 40);
    // second contract on Q, on pace (0 days ahead) and cheap; c on P is 0.7 days ahead and pays far more
    const quota = c.unitsTotal / c.durationDays;
    c.unitsDelivered = quota * 0.7;
    const d = { ...c, id: 9999, productId: Q.id, unitPrice: 11, unitsDelivered: 0, lines: 0 };
    S.contracts.active.push(d);
    Q.status = 'contract'; Q.avgSales = 0;
    const plans = planAuto(S, 1, () => 0);
    const qa = plans.find((x) => x.p.id === Q.id)!.auto, pa = plans.find((x) => x.p.id === P.id)!.auto;
    expect(qa).toBeGreaterThan(pa); // the closer to falling behind still gets most of the lines
    expect(qa + pa).toBeCloseTo(1, 5);
  });

  it('two contracts both < 1 day ahead and short of lines: neither is left at 0 lines (chaos s138245)', () => {
    const { S, c, P, Q } = scene(300, 40);
    // c on P is 0.9 days ahead and pays far more; d on Q is 0.62 days ahead (more overdue, runs first)
    const quota = c.unitsTotal / c.durationDays;
    c.unitsDelivered = quota * 0.9;
    const d = { ...c, id: 9999, productId: Q.id, unitPrice: 11, unitsDelivered: quota * 0.62, lines: 0 };
    S.contracts.active.push(d);
    Q.status = 'contract'; Q.avgSales = 0;
    const plans = planAuto(S, 4, () => 0);
    const pa = plans.find((x) => x.p.id === P.id)!.auto, qa = plans.find((x) => x.p.id === Q.id)!.auto;
    expect(pa).toBeGreaterThan(0);
    expect(qa).toBeGreaterThan(pa);
    expect(pa + qa).toBeCloseTo(4, 5);
  });

  it('a contract behind schedule is mandatory up to its quota even when retail pays more', () => {
    const { S, c, P, Q } = scene(12, 400, true, 3);
    const quota = c.unitsTotal / c.durationDays;
    const plans = planAuto(S, 1000, () => 0);
    const pl = plans.find((x) => x.p.id === P.id)!;
    expect(pl.auto * perLineGood(P)).toBeGreaterThanOrEqual(quota * 0.99);
    expect(plans.find((x) => x.p.id === Q.id)!.auto).toBeGreaterThan(0);
  });

  it('retail demand saturates; margin <= 0 gets nothing', () => {
    const { S, P, Q } = scene(12, 200, false, 3); // 3 lines of demand
    const plans = planAuto(S, 50, () => 0);
    expect(plans.find((x) => x.p.id === Q.id)!.auto).toBeLessThan(8); // ~ demand x stock cover, not the whole pool
    Q.price = 5; // below cost
    const again = planAuto(S, 50, () => 0);
    expect(again.find((x) => x.p.id === Q.id)!.auto).toBe(0);
    expect(again.find((x) => x.p.id === P.id)!.auto).toBeGreaterThan(0);
  });

  it('manual pins are respected and never auto-topped on that chip', () => {
    const { S, P, Q } = scene(300, 40);
    Q.lines = 2;
    const plans = planAuto(S, 5, (p) => (p.id === Q.id ? 2 : 0));
    expect(plans.find((x) => x.p.id === Q.id)!.auto).toBe(0);
    expect(plans.find((x) => x.p.id === P.id)!.auto).toBeGreaterThan(0);
  });

  it('explains itself: margin per line per month and a reason', () => {
    const { S, c, Q } = scene(300, 40);
    const e = lineEconomics(S);
    expect(e.contract[c.id].perMonth).toBeGreaterThan(0);
    expect(['priority', 'profit', 'saturated', 'unprofitable', 'pinned']).toContain(e.retail[Q.id].why);
  });

  it('direct contract revenue carries less sales overhead', () => {
    const S = load();
    S.months = Array.from({ length: 12 }, () => ({ y: 1985, m: 1, income: 1e8, expense: 0, net: 0, direct: 0 }));
    const a = overheadDay(S);
    S.months.forEach((m: any) => { m.direct = 5e7; });
    expect(overheadDay(S)).toBeLessThan(a);
  });
});
