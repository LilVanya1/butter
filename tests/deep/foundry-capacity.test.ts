import { expect, it } from 'vitest';
import * as CT from '../../src/sim/index.ts';
import { auditedDay, newAudited } from './harness.ts';
import { checkState, snap } from './invariants.ts';

function beforeSettlement() {
  const S = newAudited(122, 'hard', 'classic', true);
  expect(CT.dispatch(S, { t: 'design', spec: CT.defaultSpec(S) }).ok).toBe(true);
  CT.step(S, 500);
  S.day = 9616; // 30 April 1997, the day before the nightly regression
  S.company.cash = 1e9;
  const p = S.products[0];
  expect(CT.dispatch(S, { t: 'sellAllFabs' }).ok).toBe(true);
  expect(CT.dispatch(S, { t: 'orderFoundry', n: 10 }).ok).toBe(true);
  CT.dispatch(S, { t: 'lines', pid: p.id, v: 10 });
  expect(CT.dispatch(S, { t: 'orderFoundry', n: 6 }).ok).toBe(true);
  p.stock = 0;
  p.avgSales = 100_000;
  S.company.cash = -1e8; // cannot renew the reservation at month end
  return S;
}

it('audits production before the reservation lapses, then applies the smaller pool', () => {
  const S = beforeSettlement();
  expect(CT.effectiveFoundryLines(S)).toBeCloseTo(8.1);
  expect(auditedDay(S)).toEqual([]);
  expect(S.foundry?.quotaLines).toBe(0);
  expect(S.fab.used).toBeCloseTo(8.1);
  expect(CT.effectiveFoundryLines(S)).toBe(6);
  expect(auditedDay(S)).toEqual([]);
  expect(S.fab.used).toBe(6);
});

it('still rejects both kinds of overproduction on the day the quota lapses', () => {
  const S = beforeSettlement();
  const prev = snap(S);
  CT.step(S, 1);
  expect(S.foundry?.quotaLines).toBe(0);
  S.products[0].prodLines = 8.2;
  S.fab.used = 8.2;
  expect(checkState(S, false, prev).map(v => v.rule)).toEqual(['lines.used<=pool', 'fab.used<=pool']);
});

it('uses the production day shortage terms when the supply agreement also expires', () => {
  const S = beforeSettlement();
  const f = CT.initFoundry(S);
  f.shortageMult = 0.7;
  f.wsaUntilDay = S.day + 1;
  expect(CT.effectiveFoundryLines(S)).toBeCloseTo(6.6);
  const prev = snap(S);
  expect(auditedDay(S)).toEqual([]);
  expect(S.fab.used).toBeCloseTo(4.2);
  expect(CT.effectiveFoundryLines(S)).toBe(2);
  S.fab.used = 4.3;
  expect(checkState(S, false, prev).map(v => v.rule)).toEqual(['fab.used<=pool']);
});
