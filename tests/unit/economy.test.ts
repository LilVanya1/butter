import { describe, expect, it } from 'vitest';
import { dispatch } from '../../src/sim/commands';
import { loanLimit, monthlyNet, score, valuation } from '../../src/sim/economy/books';
import { bestNode, capacity, lineCost, lineOpex, waferSize } from '../../src/sim/economy/fab';
import { defaultSpec } from '../../src/sim/design/defaults';
import { step } from '../../src/sim/tick/day';
import { newGame } from '../../src/sim/tick/new-game';
import { START_YEAR } from '../../src/data/meta';

describe('economy, fab, loans, bankruptcy, and end-game', () => {
  it('fab expansion and sale enforce cash/line limits and update products', () => {
    const S = newGame({ difficulty: 'normal', seed: 10, histRivals: false, name: 'FabCo', founder: 'F' });
    const lines0 = S.fab.lines;
    expect(capacity(S)).toBe(lines0 * 60);
    expect(waferSize(S)).toBe(50.8);
    expect(bestNode(S).id).toBe('10um');
    expect(lineCost(S)).toBeGreaterThan(0);
    expect(lineOpex(S)).toBeGreaterThan(0);

    expect(dispatch(S, { t: 'expand', n: 0 }).ok).toBe(false);
    expect(dispatch(S, { t: 'expand', n: 1 }).ok).toBe(true);
    expect(S.fab.lines).toBe(lines0 + 1);

    const huge = Math.ceil(S.company.cash / lineCost(S)) + 10;
    expect(dispatch(S, { t: 'expand', n: huge }).reason).toBe('cash');

    S.products.push({
      id: 1, name: 'P1', brand: '', spec: defaultSpec(S), perf: 0.1, power: 1, temp: 40, ipc: 0.1,
      transistors: 2300, yield: 0.8, unitCost: 40, dpw: 200, waferCost: 1400, atp: 15,
      price: 300, lines: S.fab.lines, status: 'sale', stock: 0, launch: 0, sold: 0, revenue: 0, profit: 0,
      pop: 1, rep: 1, avgSales: 10, noSaleDays: 0, seg: {}, peakShare: 0, heatLevel: 0, incidents: 0,
      rdCost: 1e5, monthSold: 0, invWarn: false,
    });
  // T-28 (audit 058 #13): fabless exists only from 1984 (foundry from 1987)
    S.day = Math.round(13.2 * 365);
    expect(dispatch(S, { t: 'sell', n: lines0 }).ok).toBe(true);
    expect(S.fab.lines).toBe(1);
    expect(S.products[0].lines).toBe(1);
    expect(dispatch(S, { t: 'sell', n: 1 }).ok).toBe(true);
    expect(S.fab.lines).toBe(0);
    expect(S.products[0].lines).toBe(0);
    expect(S.foundry?.bizModel).toBe('fabless');
    const failZero = dispatch(S, { t: 'sell', n: 1 });
    expect(failZero.ok).toBe(false);
    expect(failZero.reason).toBe('noFabs');
  });

  it('loans respect loanLimit and repayLoan clamps to debt and cash', () => {
    const S = newGame({ difficulty: 'normal', seed: 11, histRivals: false, name: 'LoanCo', founder: 'F' });
    const lim = loanLimit(S);
    expect(lim).toBeGreaterThan(0);
    expect(valuation(S)).toBeGreaterThan(0);
    expect(score(S)).toBeGreaterThan(0);
    expect(monthlyNet(S)).toBe(0);

    expect(dispatch(S, { t: 'loan', v: lim + 1e6 }).reason).toBe('limit');
    expect(dispatch(S, { t: 'loan', v: 1_000_000 }).ok).toBe(true);
    expect(S.company.debt).toBe(1_000_000);

    expect(dispatch(S, { t: 'repay', v: 400_000 }).ok).toBe(true);
    expect(S.company.debt).toBe(600_000);
    expect(dispatch(S, { t: 'repay', v: 10_000_000 }).ok).toBe(true);
    expect(S.company.debt).toBe(0);
    expect(dispatch(S, { t: 'repay', v: 100 }).ok).toBe(false);
  });

  it('bankrupts after 60 consecutive negative-cash days and resets on positive cash', () => {
    const S = newGame({ difficulty: 'hard', seed: 12, histRivals: false, name: 'RedCo', founder: 'F' });
    S.company.cash = -500_000;
    S.rnd = { staff: 0, target: 0, queue: [], done: {}, royalties: [], auto: false };
    step(S, 30);
    expect(S.negDays).toBe(30);
    expect(S.gameOver).toBeNull();

    // Recovering cash resets negDays
    S.company.cash = 10_000_000;
    step(S, 1);
    expect(S.negDays).toBe(0);

    // 60 straight negative days ends the game
    S.company.cash = -10_000_000;
    const ev = step(S, 60);
    expect(S.gameOver?.reason).toBe('bankrupt');
    expect(ev.some((e) => e.type === 'gameOver')).toBe(true);
  });

  it('ends at 2030 unless endless mode is activated', () => {
    const S = newGame({ difficulty: 'easy', seed: 13, histRivals: false, name: 'EndCo', founder: 'F' });
    S.day = Math.round((Date.UTC(2030, 0, 1) - Date.UTC(START_YEAR, 0, 1)) / 86400000) - 2;
    S.company.cash = 1e9;
    const ev = step(S, 10);
    expect(S.gameOver?.reason).toBe('end');
    expect(ev.some((e) => e.type === 'gameOver')).toBe(true);

    const dayAtStop = S.day;
    step(S, 10);
    expect(S.day).toBe(dayAtStop);

    expect(dispatch(S, { t: 'endless' }).ok).toBe(true);
    expect(S.endless).toBe(true);
    expect(S.fun?.ach.endless).toBeDefined();
    step(S, 5);
    expect(S.day).toBe(dayAtStop + 5);
  });
});
