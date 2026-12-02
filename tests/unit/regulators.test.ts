import { describe, expect, it } from 'vitest';
import * as CT from '../../src/sim';

describe('Phase 4 macro crises, >70% antitrust investigations, and patent disputes', () => {
  it('applies glut 2x holding cost and shortage/sanctions crisis mechanics', () => {
    const S = CT.newGame({ difficulty: 'normal', seed: 941, histRivals: false });
    const d = CT.defaultSpec(S);
    d.name = 'CRISIS-CPU';
    d.freq = CT.maxFreq(CT.bestTech(S).node, CT.bestTech(S).trans) * 0.85;
    CT.dispatch(S, { t: 'design', spec: d });
    while (S.projects.length > 0) CT.step(S, 1);
    const p = S.products.find((x) => x.name === 'CRISIS-CPU')!;
    p.stock = 50_000;

    // Baseline holding cost
    expect(CT.crisisHoldingMult(S)).toBe(1);
    const h0 = S.month.expense.holding;
    CT.step(S, 1);
    const baseDailyHold = S.month.expense.holding - h0;

    // Active overproduction glut (dram85) -> 2x carrying cost
    S.events.push({ id: 'dram85', mult: { all: 0.82 }, until: S.day + 100 });
    expect(CT.hasGlutCrisis(S)).toBe(true);
    expect(CT.crisisHoldingMult(S)).toBe(2);
    const h1 = S.month.expense.holding;
    CT.step(S, 1);
    const glutDailyHold = S.month.expense.holding - h1;
    expect(glutDailyHold).toBeGreaterThan(baseDailyHold * 1.8);

    // Shortage / sanctions flags active during covid20 & export22
    S.events.push({ id: 'export22', mult: { high: 0.92 }, until: S.day + 100 });
    expect(CT.hasSanctionsCrisis(S)).toBe(true);
    expect(CT.hasShortageCrisis(S)).toBe(true);
    expect(CT.isFoundryShortage(S)).toBe(true);
  });

  it('triggers antitrust probe after >70% weighted share (faster with Co-op MDF), restricts Co-op MDF on settle, and auto-resolves timeouts', () => {
    const S = CT.newGame({ difficulty: 'normal', seed: 942, histRivals: false });
    S.company.cash = 500_000_000;
    S.day = Math.round((1995 - 1971) * 365);
    S.lastShares = { high: { you: 0.78 }, mid: { you: 0.78 }, low: { you: 0.78 }, laptop: { you: 0.78 }, server: { you: 0.78 }, emb: { you: 0.78 } };
    expect(CT.dispatch(S, { t: 'coopMdf', on: true }).ok).toBe(true);
    expect(S.platform!.coopMdf).toBe(true);

    // With coopMdf active, antitrust threshold drops from 12 to 9 months
    for (let m = 0; m < 8; m++) CT.regulatorsMonthly(S, 1995);
    expect(S.reg!.monthsOver70).toBe(8);
    expect(S.reg!.active).toBeNull();

    CT.regulatorsMonthly(S, 1995);
    expect(S.reg!.active?.id).toBe('antitrust');
    expect(S.reg!.antitrustFired).toBe(1);

    // Reject unknown choice
    expect(CT.dispatch(S, { t: 'regulator', c: 'bogus' }).ok).toBe(false);

    // Settle -> fine paid, coopMdf disabled & restricted for 3 years
    const cashBefore = S.company.cash;
    const fineEst = Math.round(S.reg!.active!.fine * 0.55);
    expect(CT.dispatch(S, { t: 'regulator', c: 'settle' }).ok).toBe(true);
    expect(S.reg!.active).toBeNull();
    expect(S.platform!.coopMdf).toBe(false);
    expect(Math.round(cashBefore - S.company.cash)).toBe(fineEst);
    const reEnable = CT.dispatch(S, { t: 'coopMdf', on: true });
    expect(reEnable.ok).toBe(false);
    expect(reEnable.reason).toBe('rebatesBan');

    // Auto-timeout enforcement when ignored past untilDay
    S.reg!.active = { id: 'antitrust', subId: 'ftc_eu', untilDay: S.day - 1, fine: 40_000_000, royaltyPct: 0 };
    const beforeAuto = S.company.cash;
    CT.regulatorsMonthly(S, 1995);
    expect(S.reg!.active).toBeNull();
    expect(beforeAuto - S.company.cash).toBeGreaterThanOrEqual(40_000_000);
  });

  it('supports patent cross-licensing, lump settlement, countersuit, and format-6 save compatibility', () => {
    const S = CT.newGame({ difficulty: 'normal', seed: 943, histRivals: false });
    S.company.cash = 300_000_000;
    CT.initRegulators(S).active = {
      id: 'patent', subId: 'pat_test', rivalName: 'Intol', untilDay: S.day + 60, fine: 20_000_000, royaltyPct: 0.015,
    };

    // Save/load preserves active regulator state
    const loaded = CT.deserialize(CT.serialize(S));
    expect(loaded.reg?.active?.id).toBe('patent');
    expect(loaded.reg?.active?.rivalName).toBe('Intol');

    // Choose cross-license -> zero immediate cash loss, +1.5% royalty active
    const c0 = loaded.company.cash;
    expect(CT.dispatch(loaded, { t: 'regulator', c: 'license' }).ok).toBe(true);
    expect(loaded.company.cash).toBe(c0);
    expect(loaded.reg!.active).toBeNull();
    expect(CT.royaltyRate(loaded)).toBeCloseTo(0.015, 4);

    // Countersue resolves another active dispute without NaN or broken state
    loaded.reg!.active = {
      id: 'patent', subId: 'pat_counter', rivalName: 'AMB', untilDay: loaded.day + 60, fine: 10_000_000, royaltyPct: 0.015,
    };
    loaded.researched.arch = { p4: true, ss: true, ooo: true };
    expect(CT.dispatch(loaded, { t: 'regulator', c: 'countersue' }).ok).toBe(true);
    expect(loaded.reg!.active).toBeNull();
    expect(Number.isFinite(loaded.company.cash)).toBe(true);
  });
});
