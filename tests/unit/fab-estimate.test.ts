import { expect, it } from 'vitest';
import { NODES } from '../../src/data/nodes';
import { dispatch, lineCost, lineOpex, newGame, replay, serialize } from '../../src/sim';
import { compareGeneration, quoteExpansion } from '../../src/sim/factory/estimate';

it('prices all 25 equipment packages with the actual founder and node multipliers', () => {
  const S = newGame({ seed: 8919, trait: 'fab_master' });
  for (const node of NODES) {
    S.researched.node[node.id] = true;
    const q = quoteExpansion(S, 4);
    expect(q.total).toBe(lineCost(S) * 4);
    expect(q.upkeep30).toBeCloseTo(lineOpex(S) * 120);
    expect(Object.values(q.parts).reduce((a, b) => a + b)).toBeCloseTo(q.total);
    expect(q.wafersAfter - q.wafersBefore).toBe(240);
  }
  expect(compareGeneration(S, 4)).toBeUndefined();
});

it('applies one quote once, rejects stale orders without logging, and replays the ledger', () => {
  const S = newGame({ seed: 1000 });
  const q = quoteExpansion(S, 2);
  const c = { t: 'expand', n: q.n, revision: q.revision } as const;
  expect(dispatch(S, c).ok).toBe(true);
  expect(dispatch(S, c)).toEqual({ ok: false, reason: 'fabQuote' });
  expect(S.company.cash).toBe(q.cashAfter);
  expect(S.log).toHaveLength(1);
  const copy = replay(S.setup!, S.log!, S.day);
  expect(JSON.parse(serialize(copy)).state).toEqual(JSON.parse(serialize(S)).state);
});

it.each([0, -1, 0.1, 2 ** 32 + 1, NaN])('rejects invalid or unaffordable quantities (%s)', n => {
  const S = newGame({ seed: 6 });
  const cash = S.company.cash;
  expect(dispatch(S, { t: 'expand', n }).ok).toBe(false);
  expect(S.company.cash).toBe(cash);
  expect(S.log).toHaveLength(0);
});

it.each([
  ['10um', 'refit', 120], ['600nm', 'rebuild', 270], ['250nm', 'qualify', 30],
  ['180nm', 'rebuild', 270], ['7nm', 'rebuild', 270],
] as const)('compares a %s room to a parallel build without affecting production', (node, change, days) => {
  const S = newGame({ seed: 1000 });
  S.researched.node[node] = true;
  const before = structuredClone(S);
  const q = compareGeneration(S, 4)!;
  expect(q).toMatchObject({ change, days, offline: 240, newRoom: { days: 360 } });
  expect(q.cost + q.breakEven30 * days / 30).toBeCloseTo(q.newRoom.cost);
  if (node === '180nm') {
    expect(q.target.wafer).toBe(300);
    expect(q.cost / 1e6).toBeCloseTo(35.16, 2);
  }
  expect(S).toEqual(before);
  S.foundry!.leasedOutLines = 1;
  expect(compareGeneration(S, 4)).toBeUndefined();
});
