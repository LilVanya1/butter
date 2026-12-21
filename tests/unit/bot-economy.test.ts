import { expect, it } from 'vitest';
import { chipsetCost, gameYf, newGame } from '../../src/sim';
import { makeBot } from '../bot';

it.each([-1, 0, 1])('checks the actual chipset price at the four-cost reserve boundary (%i)', (delta) => {
  const S = newGame({ seed: 8919 });
  S.day = 18 * 365;
  const cost = chipsetCost(gameYf(S));
  S.company.cash = cost * 4 + delta;
  S._ledger = [];
  const act = makeBot(S, 'bot');
  act();
  expect(S.platform?.sockets[0].hasChipset).toBe(delta > 0);
  if (delta > 0) {
    expect(S._ledger).toContainEqual(['design', -cost]);
    act();
    expect(S.log?.filter(e => e.c.t === 'buildChipset')).toHaveLength(1);
  }
});

it('reserves the pre-sale production load exactly once and keeps the WSA partner', () => {
  const S = newGame({ seed: 16838 });
  S.day = 40 * 365;
  S.company.cash = 2e9;
  S.fab.lines = 90;
  S.fab.used = 85;
  makeBot(S, 'fabless_pro')();
  expect(S.foundry).toMatchObject({ bizModel: 'fabless', foundryPartner: 'glo_like', quotaLines: 136 });
  expect(S.log?.filter(e => e.c.t === 'orderFoundry')).toHaveLength(1);
});
