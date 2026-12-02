import { describe, expect, it } from 'vitest';
import { HIST_CHIPS } from '../../src/data/history/chips';
import { histStats } from '../../src/sim/rivals/hist-model';
import { histMonthly } from '../../src/sim/rivals/hist-life';
import { rivalActive } from '../../src/sim/rivals/init';
import { step } from '../../src/sim/tick/day';
import { newGame } from '../../src/sim/tick/new-game';

describe('historical and procedural rivals', () => {
  it('histStats calibrates known historical processors cleanly', () => {
    const c4004 = HIST_CHIPS.find((c) => c.name === '4004')!;
    const p60 = HIST_CHIPS.find((c) => c.name === 'Pentagon 60')!;
    const st1 = histStats(c4004);
    const st2 = histStats(p60);
    expect(st1.perf).toBeGreaterThan(0.05);
    expect(st1.perf).toBeLessThan(0.2);
    expect(st2.perf).toBeGreaterThan(60);
    expect(st2.price2026).toBeGreaterThan(p60.price);
  });

  it('historical rivals enter, launch chips, exit, and spawn successors', () => {
    const S = newGame({ difficulty: 'normal', seed: 30, histRivals: true, name: 'HistCo', founder: 'F' });
    S.company.cash = 1e12;
    const ti = S.rivals.find((r) => r.id === 'texin')!;
    const intol = S.rivals.find((r) => r.id === 'intol')!;
    const appel = S.rivals.find((r) => r.id === 'appel')!;
    expect(rivalActive(appel)).toBe(false);

    // Advance to 1986: TI should have exited (exit: 1985), Intol should have launched chips
    step(S, 15 * 365 + 60);
    expect(ti.dead).toBe(true);
    expect(ti.products.length).toBe(0);
    expect(intol.products.length).toBeGreaterThan(0);

    // Procedural successor after historical lineup ends
    const amb = S.rivals.find((r) => r.id === 'amb')!;
    amb.entered = true;
    amb.chipPtr = 999;
    amb.lastLaunch = S.day - 700;
    const before = amb.genN || 0;
    histMonthly(S, amb, 2028, 0.2);
    expect(amb.genN).toBe(before + 1);
  });

  it('procedural rivals operate, expand, and can go bankrupt without historical mode', () => {
    const S = newGame({ difficulty: 'normal', seed: 31, histRivals: false, name: 'ProcCo', founder: 'F' });
    expect(S.rivals.length).toBe(4);
    step(S, 365 * 4);
    expect(S.rivals.some((r) => r.products.length > 0)).toBe(true);

    const broke = S.rivals[0];
    broke.cash = -1e10;
    step(S, 35);
    expect(broke.dead).toBe(true);
    expect(broke.products.length).toBe(0);
  });
});
