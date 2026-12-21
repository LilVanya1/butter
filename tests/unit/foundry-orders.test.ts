import { expect, it } from 'vitest';
import * as CT from '../../src/sim';
import { foundryMonthly } from '../../src/sim/foundry/actions';

function spun() {
  const S = CT.newGame({ seed: 8919 });
  S.day = 50 * 365;
  S.fab.lines = 286;
  S.company.cash = 2e9;
  const quote = CT.quoteSpinoff(S);
  expect(quote).toMatchObject({ n: 286, quota: 280, until: S.day + 1825 });
  expect(CT.dispatch(S, { t: 'sellAllFabs' })).toMatchObject({ ok: true, proceeds: quote.proceeds });
  expect(S.foundry?.quotaLines).toBe(280);
  return S;
}

it.each([0, 200, 201, 400])('quotes the accepted UMS order once for a request of %i', n => {
  const S = spun();
  expect(CT.dispatch(S, { t: 'foundryPartner', partner: 'umc_like' }).ok).toBe(true);
  expect(S.foundry?.wsaUntilDay).toBeUndefined();
  expect(S.foundry?.quotaLines).toBe(0);
  const before = S.company.cash;
  const q = CT.quoteFoundry(S, n);
  expect(q.accepted).toBe(Math.min(200, n));
  expect(q.deposit).toBe(Math.round(CT.lineCost(S) * 0.025 * q.accepted));
  for (let i = 0; i < 2; i++) {
    expect(CT.dispatch(S, { t: 'orderFoundry', n }).ok).toBe(true);
    expect(S.foundry?.quotaLines).toBe(q.accepted);
    expect(S.company.cash).toBe(before - q.deposit);
    expect(CT.capacity(S)).toBeCloseTo(q.available * 60);
  }
  expect(CT.tenderCapacity(S, 50, 30, { dpw: 3, yield: 0.5 }).reach).toBeCloseTo(200 * 0.7);
});

it('does not log or charge a rejected reservation, honors the exact deposit boundary', () => {
  const S = spun();
  CT.dispatch(S, { t: 'orderFoundry', n: 0 });
  const commands = S.log?.length;
  const q = CT.quoteFoundry(S, 11);
  S.company.cash = q.deposit - 1;
  expect(CT.dispatch(S, { t: 'orderFoundry', n: 11 })).toEqual({ ok: false, reason: 'cash' });
  expect(S.log).toHaveLength(commands!);
  expect(S.company.cash).toBe(q.deposit - 1);
  expect(S.foundry?.quotaLines).toBe(0);
  S.company.cash++;
  expect(CT.dispatch(S, { t: 'orderFoundry', n: 11 }).ok).toBe(true);
  expect(S.company.cash).toBe(0);
  expect(CT.tenderCapacity(S, 100, 1, { dpw: 1, yield: 1 }).reach).toBeCloseTo(12.1);
});

it('bills the exact fee once and releases unpaid reservations to spot next month', () => {
  const S = spun();
  S.day += 4 * 365;
  const { monthly } = CT.quoteFoundry(S, 280);
  S.company.cash = monthly;
  S._ledger = [];
  foundryMonthly(S, CT.gameYf(S));
  expect(S.foundry?.quotaLines).toBe(280);
  S.day += 31;
  foundryMonthly(S, CT.gameYf(S));
  expect(S.company.cash).toBe(0);
  expect(S._ledger).toEqual([['fab', -monthly]]);
  expect(S.news[0].k).toBe('quota_lapsed');
  expect(S.foundry?.quotaLines).toBe(0);
  expect(CT.capacity(S)).toBe(360);
});

it('terminates the agreement on return to IDM and excludes leased lines from available capacity', () => {
  const S = spun();
  expect(CT.dispatch(S, { t: 'expand', n: 5 }).ok).toBe(true);
  expect(S.foundry).toMatchObject({ bizModel: 'idm', quotaLines: 0 });
  expect(S.foundry?.wsaUntilDay).toBeUndefined();
  expect(CT.dispatch(S, { t: 'leaseLines', n: 3 }).ok).toBe(true);
  expect(CT.capacity(S)).toBe(120);
  expect(CT.dispatch(S, { t: 'orderFoundry', n: 30 }).ok).toBe(false);
});
