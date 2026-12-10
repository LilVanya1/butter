import { describe, expect, it } from 'vitest';
import * as CT from '../../src/sim';
import { makeBot } from '../bot';

// T-28 (audit 058 #13): fabless from 1984, foundry from 1987 — play there with logged bot commands so replay still holds.
function played(seed: number, hist: boolean, until = 1988) {
  const S = CT.newGame({ difficulty: 'normal', seed, histRivals: hist });
  expect(CT.dispatch(S, { t: 'bizModel', mode: 'foundry' }).reason).toBe('eraFoundry');
  const act = makeBot(S as never, 'bot' as never);
  while (CT.gameYear(S) < until && !S.gameOver) { if (S.day % 30 === 1) act(); CT.step(S, 1); }
  return S;
}

describe('Phase 3 business models (IDM / Fabless / Foundry), HBM, NPU, IP licensing', () => {
  it('enforces bizModel guards, sells all fabs in a GlobalFoundries-style spin-off, and runs zero-opex Fabless production', () => {
    const S = played(901, true);
    expect(CT.initFoundry(S).bizModel).toBe('idm');

    // Cannot switch directly to fabless while holding physical fabs
    expect(CT.dispatch(S, { t: 'bizModel', mode: 'fabless' }).ok).toBe(false);
    expect(CT.dispatch(S, { t: 'bizModel', mode: 'fabless' }).reason).toBe('hasFabs');

    // Can switch to foundry when fab.lines >= 2
    expect(S.fab.lines).toBeGreaterThanOrEqual(2);
    expect(CT.dispatch(S, { t: 'bizModel', mode: 'foundry' }).ok).toBe(true);
    expect(S.foundry!.bizModel).toBe('foundry');

    // Spin off all fabs -> +65% proceeds, 0 physical lines, 5-yr WSA, fabless active
    const cashBefore = S.company.cash;
    const expectedProceeds = Math.round(CT.lineCost(S) * S.fab.lines * 0.65);
    const spin = CT.dispatch(S, { t: 'sellAllFabs' });
    expect(spin.ok).toBe(true);
    expect(S.fab.lines).toBe(0);
    expect(S.foundry!.bizModel).toBe('fabless');
    expect(S.foundry!.wsaUntilDay).toBe(S.day + 5 * 365);
    expect(Math.round(S.company.cash - cashBefore)).toBe(expectedProceeds);

    // Design & launch a chip as Fabless -> est.fabPerWafer = 0, zero daily 'fab' upkeep, pays foundry wafer rate
    const d = CT.defaultSpec(S);
    d.name = 'FABLESS-1';
    d.freq = CT.maxFreq(CT.bestTech(S).node, CT.bestTech(S).trans) * 0.8;
    const est = CT.planDesign(S, { ...d });
    expect(est.fabPerWafer).toBe(0);
    expect(est.fullUnitCost).toBeCloseTo(est.unitCost, 6);

    const ds = CT.dispatch(S, { t: 'design', spec: d });
    expect(ds.ok).toBe(true);
    while (S.projects.length > 0) CT.step(S, 1);
    const ship = S.products.find((p) => p.name === 'FABLESS-1');
    expect(ship).toBeDefined();

    // Advance inside the month (zero daily fab upkeep) + verify across month-end only small quota retainer applies
    const stock0 = ship!.stock;
    const fabBefore = S.month.expense.fab;
    const beforeDay = S.day;
    CT.step(S, 5);
    expect(ship!.stock).toBeGreaterThan(stock0);
    const deltaFab = S.month.expense.fab - fabBefore;
    if (CT.dateOf(beforeDay).m === CT.dateOf(S.day).m) expect(deltaFab).toBe(0);
    else expect(S.month.expense.fab).toBeLessThan(CT.lineCost(S) * 0.01 * S.foundry!.quotaLines);
    expect(S.month.expense.wafers).toBeGreaterThan(0);

    // Reserve extra quota and verify determinism via replay
    const curQuota = S.foundry!.quotaLines;
    expect(CT.dispatch(S, { t: 'orderFoundry', n: curQuota + 4 }).ok).toBe(true);
    expect(S.foundry!.quotaLines).toBe(curQuota + 4);
    const R = CT.replay(S.setup!, S.log!, S.day);
    expect(JSON.parse(CT.serialize(R)).state).toEqual(JSON.parse(CT.serialize(S)).state);
  });

  it('allows selling piecemeal down to the very last fab line (1 -> 0) and auto-switches to Fabless', () => {
    const S = played(906, false);
    while (S.fab.lines > 1) expect(CT.dispatch(S, { t: 'sell', n: 1 }).ok).toBe(true);
    expect(S.fab.lines).toBe(1);
    expect(S.foundry!.bizModel).toBe('idm');

    // Selling the very last line (1 -> 0) now succeeds and flips to fabless with a base quota
    const last = CT.dispatch(S, { t: 'sell', n: 1 });
    expect(last.ok).toBe(true);
    expect(S.fab.lines).toBe(0);
    expect(S.foundry!.bizModel).toBe('fabless');
    expect(S.foundry!.quotaLines).toBeGreaterThanOrEqual(6);
    expect(CT.dispatch(S, { t: 'sell', n: 1 }).reason).toBe('noFabs');

    // Replay matches bit for bit
    const R = CT.replay(S.setup!, S.log!, S.day);
    expect(JSON.parse(CT.serialize(R)).state).toEqual(JSON.parse(CT.serialize(S)).state);
  });

  it('earns Foundry contract revenue on leased lines and amplifies earnings during 2020-23 shortage', () => {
    const S = CT.newGame({ difficulty: 'normal', seed: 902, histRivals: false });
    // Expand to 6 lines and switch to pure Foundry leasing 4 lines
    S.company.cash = 500e6;
    S.day = Math.round(16.5 * 365); // T-28: the foundry business starts with TSMC in 1987
    expect(CT.dispatch(S, { t: 'expand', n: 4 }).ok).toBe(true);
    expect(CT.dispatch(S, { t: 'bizModel', mode: 'foundry' }).ok).toBe(true);
    expect(CT.dispatch(S, { t: 'leaseLines', n: 4 }).ok).toBe(true);
    CT.step(S, 10);
    expect(S.month.income.foundry || 0).toBeGreaterThan(0);
    const normIncome = S.month.income.foundry || 0;

    // Trigger shortage -> leased foundry revenue rises while non-WSA fabless wafer mult rises
    S.foundry!.shortageMult = 0.7;
    const baseMonthFoundry = S.month.income.foundry || 0;
    CT.step(S, 10);
    expect((S.month.income.foundry || 0) - baseMonthFoundry).toBeGreaterThan(normIncome);

    // Fabless in shortage without WSA pays higher wafer mult than with WSA
    const fb = CT.newGame({ difficulty: 'normal', seed: 903, histRivals: false });
    fb.day = Math.round((2021 - 1971) * 365);
    CT.dispatch(fb, { t: 'sellAllFabs' });
    const dummy = { waferCost: 100 } as unknown as Parameters<typeof CT.fablessWaferMult>[1];
    const withWsa = CT.fablessWaferMult(fb, dummy, 2021);
    fb.foundry!.wsaUntilDay = 0; // expire WSA
    const noWsa = CT.fablessWaferMult(fb, dummy, 2021);
    expect(noWsa).toBeGreaterThan(withWsa * 1.35);
  });

  it('implements HBM stacked memory and NPU tensor blocks cleanly in evalDesign and segment appeal', () => {
    const S = CT.newGame({ difficulty: 'normal', seed: 904, histRivals: false });
    S.day = Math.round((2018 - 1971) * 365);
    ['7nm', '10nm', '14nm', '22nm', '28nm', '32nm', '45nm'].forEach((id) => { S.researched.node[id] = true; });
    S.researched.trans.finfet = true;
    S.researched.pkg.LGA = true;
    S.researched.arch = { p4: true, ss: true, ooo: true, bp: true, smt: true, mc: true, x64: true };
    S.researched.mem = { async: true, fpm: true, edo: true, sdram: true, ddr: true, ddr2: true, ddr3: true, ddr4: true };
    S.researched.feat = { cache: true, cachectl: true, fpu: true, imc: true, igpu: true, nx: true, risc: true };

    const base = {
      node: '7nm', trans: 'finfet', pkg: 'LGA', isa: 'risc' as const, freq: 2800, area: 140,
      cores: 16, l1: 64, l2: 512, l3: 32768, smt: false, fpu: true, igpu: true,
    };
    const e0 = CT.planDesign(S, { ...base });
    expect(e0.hbmCost || 0).toBe(0);

    // Gated before research
    expect(CT.planDesign(S, { ...base, hbm: true }).errors).toContain('needHbm');
    expect(CT.planDesign(S, { ...base, npu: true }).errors).toContain('needNpu');

    // Research unlocked -> clean design, HBM raises cost + reduces old-mem lag + boosts server/high, NPU boosts mobile/laptop
    S.researched.feat.hbm = true;
    S.researched.feat.npu = true;
    const withBoth = { ...base, hbm: true, npu: true };
    const eBoth = CT.planDesign(S, withBoth);
    expect(eBoth.errors).toEqual([]);
    expect(eBoth.hbmCost || 0).toBeGreaterThan(10);
    expect(eBoth.unitCost).toBeGreaterThan(e0.unitCost);
    expect(eBoth.rdCost).toBeGreaterThan(e0.rdCost);

    const apBase = CT.appealVec(S.products.length ? base : { ...base, feat: Object.keys(S.researched.feat) }, 2023);
    const apBoth = CT.appealVec({ ...withBoth, feat: Object.keys(S.researched.feat) }, 2023);
    expect(apBoth.server).toBeGreaterThan(apBase.server * 1.18);
    expect(apBoth.mobile).toBeGreaterThan(apBase.mobile * 1.12);
    expect(apBoth.laptop).toBeGreaterThan(apBase.laptop * 1.12);
  });

  it('pays monthly ARM-like IP royalties once architecture IP licensing is published', () => {
    const S = CT.newGame({ difficulty: 'normal', seed: 905, histRivals: false });
    // Cannot enable IP before shipping a design or RISC
    expect(CT.dispatch(S, { t: 'publishIp', on: true }).ok).toBe(false);
    S.researched.feat.risc = true;
    S.researched.arch.ooo = true;
    expect(CT.dispatch(S, { t: 'publishIp', on: true }).ok).toBe(true);
    CT.step(S, 35);
    expect(S.foundry!.ipDeals).toBeGreaterThan(0);
    expect(S.foundry!.ipRevenueTotal).toBeGreaterThan(0);
  });
});
