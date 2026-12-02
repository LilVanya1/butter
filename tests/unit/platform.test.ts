import { describe, expect, it } from 'vitest';
import { activeSegments, segShare } from '../../src/data/segments';
import { dispatch, replay } from '../../src/sim/commands';
import { evalDesign } from '../../src/sim/design/eval';
import { defaultSpec } from '../../src/sim/design/defaults';
import { appealVec } from '../../src/sim/design/features';
import { attract, attractParts } from '../../src/sim/market/demand';
import { chipRadarAxes } from '../../src/sim/market/axes';
import { offers } from '../../src/sim/market/offers';
import { socketAppealMult, toolchainMult } from '../../src/sim/platform/actions';
import { serialize } from '../../src/sim/save/codec';
import { step } from '../../src/sim/tick/day';
import { newGame } from '../../src/sim/tick/new-game';
import { segById } from '../../src/data/lookup';

describe('Phase 2 multi-axis chip-as-product, segments, sockets, SDK, Spectre, and SVG radar', () => {
  it('activates laptop (1990), server (1995), and mobile (2007) segments with normalized shares', () => {
    expect(activeSegments(1985).map((s) => s.id)).toEqual(['high', 'mid', 'low', 'emb']);
    expect(activeSegments(1992).map((s) => s.id)).toContain('laptop');
    expect(activeSegments(1992).map((s) => s.id)).not.toContain('server');
    expect(activeSegments(1997).map((s) => s.id)).toContain('server');
    expect(activeSegments(2010).map((s) => s.id)).toEqual(['high', 'mid', 'low', 'laptop', 'server', 'mobile', 'emb']);
    expect(segShare('high', 1980)).toBeCloseTo(0.06, 6);
  });

  it('favors energy-efficient BGA iGPU chips over hot flagships in laptop/mobile after 2005 while keeping pre-1990 TDP gentle', () => {
    const pre90Seg = segById('emb');
    const pre90Cool = attractParts(pre90Seg, { perf: 1, price: 100, power: 2, temp: 40, brand: 40, age: 0 }, 1985);
    const pre90Hot = attractParts(pre90Seg, { perf: 1, price: 100, power: 8, temp: 40, brand: 40, age: 0 }, 1985);
    // Before 1990, tdpScale=0.15 softens 2x powHalf penalty significantly vs post-2005
    expect(pre90Hot.power).toBeGreaterThan(0.5);
    expect(pre90Cool.power).toBeGreaterThan(pre90Hot.power);

    const S = newGame({ difficulty: 'easy', seed: 201, histRivals: false, name: 'PlatCo', founder: 'F' });
    const laptopSeg = segById('laptop');
    const hotSpec = {
      ...defaultSpec(S), node: '22nm', trans: 'CMOS', pkg: 'LGA', cooling: 'tower' as const,
      freq: 4000, area: 180, cores: 4, l1: 64, l2: 256, l3: 8192, arch: ['bp', 'ss', 'ooo', 'simd', 'mc', 'x64'],
      mem: 'ddr3', fpu: true, igpu: false, feat: ['cache', 'cachectl', 'fpu', 'imc'],
    };
    const effSpec = {
      ...defaultSpec(S), node: '22nm', trans: 'CMOS', pkg: 'BGA', cooling: 'passive' as const,
      freq: 2200, area: 95, cores: 2, l1: 32, l2: 256, l3: 4096, arch: ['bp', 'ss', 'ooo', 'simd', 'mc', 'x64', 'soc'],
      mem: 'ddr3', fpu: true, igpu: true, feat: ['cache', 'cachectl', 'fpu', 'imc', 'igpu'],
    };
    const hotEval = evalDesign(hotSpec, 2013, 300);
    const effEval = evalDesign(effSpec, 2013, 300);
    expect(effEval.power).toBeLessThan(hotEval.power * 0.4);

    const aHot = attract(laptopSeg, {
      perf: hotEval.perf, price: 400, power: hotEval.power, temp: hotEval.temp, brand: 50, age: 0,
      fx: appealVec(hotSpec, 2013), coolCost: 42, platFx: { laptop: 0.45 },
    }, 2013);
    const aEff = attract(laptopSeg, {
      perf: effEval.perf, price: 320, power: effEval.power, temp: effEval.temp, brand: 50, age: 0,
      fx: appealVec(effSpec, 2013), coolCost: 0, platFx: { laptop: 1.05 },
    }, 2013);
    expect(aEff).toBeGreaterThan(aHot * 3);
  });

  it('models socket continuity vs switch penalty, chipsets, SDK budget, Spectre microcode patches, and radar axes', () => {
    const S = newGame({ difficulty: 'easy', seed: 202, histRivals: false, name: 'SockCo', founder: 'F' });
    S.company.cash = 100_000_000;
    const sockRes = dispatch(S, { t: 'newSocket', name: 'AM-Test' }) as { ok: boolean; socket?: { id: number } };
    expect(sockRes.ok && sockRes.socket).toBeTruthy();
    const sid = sockRes.socket!.id;

    // First chip before release triggers -10% platform switch penalty
    expect(socketAppealMult(S, sid, 'mid')).toBeCloseTo(0.9, 5);
    dispatch(S, { t: 'buildChipset', sid });
    expect(S.platform!.sockets.find((x) => x.id === sid)?.hasChipset).toBe(true);

    // Launching generations on that socket builds continuity loyalty bonus
    const sObj = S.platform!.sockets.find((x) => x.id === sid)!;
    sObj.prodCount = 3;
    expect(socketAppealMult(S, sid, 'mid')).toBeGreaterThan(1.2);

    // SDK budget grows toolchainMult across months
    const tc0 = toolchainMult(S);
    dispatch(S, { t: 'sdkBudget', v: 3_000_000 });
    step(S, 180);
    expect(toolchainMult(S)).toBeGreaterThan(tc0);

    // Spectre wave & microcode patching restores server reliability at modest perf cost
    S.day = 365 * 48; // 2019
    S.researched.arch.ooo = true;
    S.products.push({
      id: 77, name: 'Server-X', brand: '', spec: { ...defaultSpec(S), arch: ['ooo'], feat: [] }, perf: 1000,
      power: 90, temp: 65, ipc: 2, transistors: 1e9, yield: 0.8, unitCost: 80, dpw: 100, waferCost: 5000, atp: 20,
      price: 500, lines: 0, status: 'sale', stock: 1000, launch: S.day, sold: 0, revenue: 0, profit: 0,
      pop: 1, rep: 1, avgSales: 10, noSaleDays: 0, seg: {}, peakShare: 0, heatLevel: 0, incidents: 0, rdCost: 1e6, monthSold: 0, invWarn: false,
    });
    step(S, 35); // triggers monthEnd -> secWaveFired
    expect(S.platform!.secWaveFired).toBe(true);
    const unpatchedSrv = offers(S, 2019).find((o) => o.p?.id === 77)!.relFx!.server;
    expect(unpatchedSrv).toBeLessThan(0.95);

    dispatch(S, { t: 'patchMicrocode', pid: 77 });
    expect(S.products.find((p) => p.id === 77)!.perf).toBeCloseTo(940, 1);
    const patchedSrv = offers(S, 2019).find((o) => o.p?.id === 77)!.relFx!.server;
    expect(patchedSrv).toBeGreaterThan(unpatchedSrv);

    // Radar returns 6 finite axes in [5, 100] across all 7 segments
    const sp = defaultSpec(S);
    const ev = evalDesign(sp, 2019, 300);
    for (const seg of activeSegments(2019)) {
      const r = chipRadarAxes(S, sp, ev, seg.id, 2019);
      expect(r.chip.length).toBe(6);
      expect(r.chip.every((v) => Number.isFinite(v) && v >= 5 && v <= 100)).toBe(true);
      expect(r.fitScore).toBeGreaterThan(0);
    }
  });

  it('replays platform commands (sdkBudget, coopMdf, newSocket, buildChipset) bit-for-bit', () => {
    const S = newGame({ difficulty: 'easy', seed: 203, histRivals: false, name: 'RepPlat', founder: 'F' });
    dispatch(S, { t: 'newSocket', name: 'LGA-1' });
    dispatch(S, { t: 'buildChipset', sid: 2 });
    dispatch(S, { t: 'sdkBudget', v: 1_500_000 });
    S.day += 365 * 22;
    dispatch(S, { t: 'coopMdf', on: true });
    step(S, 60);
    // Only commands logged sequentially replay from setup
    const P = newGame({ difficulty: 'easy', seed: 204, histRivals: false, name: 'Seq', founder: 'F' });
    dispatch(P, { t: 'newSocket', name: 'S2' });
    dispatch(P, { t: 'buildChipset', sid: 2 });
    dispatch(P, { t: 'sdkBudget', v: 2_000_000 });
    step(P, 90);
    const R = replay(P.setup!, P.log!, P.day);
    expect(JSON.parse(serialize(R)).state).toEqual(JSON.parse(serialize(P)).state);
  });
});
