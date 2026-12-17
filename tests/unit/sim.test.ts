// 0.0.2b: property tests (fast-check) for the design model and the simulation, plus replay of the command log.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import * as CT from '../../src/sim/index';
import { NODES } from '../../src/data/nodes';
import { TRANSISTORS } from '../../src/data/transistors';
import { PACKAGES } from '../../src/data/packages';
import { ARCH } from '../../src/data/arch';
import { MEMGENS } from '../../src/data/memgen';
import { FEATS } from '../../src/data/features';
import { SEGMENTS } from '../../src/data/segments';
import { L1_STEPS, L2_STEPS, L3_STEPS } from '../../src/data/economy';
import { makeBot } from '../bot';
import type { DesignSpec } from '../../src/types/design';
import type { GameState } from '../../src/types/state';

const pick = <T,>(a: readonly T[]) => fc.constantFrom(...a);
const specArb = fc.record({
  node: pick(NODES.map((n) => n.id)), trans: pick(TRANSISTORS.map((t) => t.id)), pkg: pick(PACKAGES.map((p) => p.id)),
  freq: fc.double({ min: 0.1, max: 8000, noNaN: true }), area: fc.integer({ min: 2, max: 900 }), cores: fc.integer({ min: 1, max: 64 }),
  l1: pick(L1_STEPS), l2: pick(L2_STEPS), l3: pick(L3_STEPS), smt: fc.boolean(),
  arch: fc.subarray(ARCH.map((a) => a.id)), feat: fc.subarray(FEATS.map((f) => f.id)), mem: pick(MEMGENS.map((m) => m.id)),
  isa: fc.constantFrom(undefined, 'cisc32' as const, 'risc' as const), pipe: fc.constantFrom(undefined, 'deep' as const), fpu: fc.boolean(), igpu: fc.boolean(),
  cooling: fc.constantFrom(undefined, 'passive' as const, 'box' as const, 'tower' as const), ocUnlocked: fc.boolean(), strictVal: fc.boolean(),
  proc: fc.constant([] as string[]),
});

describe('evalDesign properties', () => {
  it('never returns NaN/Infinity; yield in [0,1]; costs and time positive', () => {
    fc.assert(
      fc.property(specArb, fc.double({ min: 1971, max: 2030, noNaN: true }), (sp, yf) => {
        const e = CT.evalDesign(sp as unknown as DesignSpec, yf, 300);
        for (const k of ['perf', 'power', 'temp', 'unitCost', 'rdCost', 'transistors', 'ipc'] as const) expect(Number.isFinite(e[k]), k).toBe(true);
        expect(e.yield).toBeGreaterThanOrEqual(0);
        expect(e.yield).toBeLessThanOrEqual(1);
        expect(e.perf).toBeGreaterThanOrEqual(0);
        expect(e.rdDays).toBeGreaterThan(0);
        expect(e.rdCost).toBeGreaterThan(0);
      }),
      { numRuns: 400 },
    );
  });
  it('more clock never lowers performance below the overclock limit', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.2, max: 0.9, noNaN: true }), (k) => {
        const base = { node: '1um', trans: 'CMOS', pkg: 'PGA', area: 100, cores: 1, l1: 8, l2: 0, l3: 0, smt: false, arch: ['bp'], feat: ['cache'], mem: 'fpm', proc: [] };
        const fm = CT.maxFreq(NODES[5], TRANSISTORS.find((t) => t.id === 'CMOS')!);
        const a = CT.evalDesign({ ...base, freq: fm * k } as unknown as DesignSpec, 1988, 150);
        const b = CT.evalDesign({ ...base, freq: fm * (k + 0.05) } as unknown as DesignSpec, 1988, 150);
        expect(b.perf).toBeGreaterThanOrEqual(a.perf * 0.999);
      }),
      { numRuns: 60 },
    );
  });
});

function playTo(seed: number, year: number, difficulty: 'easy' | 'normal' | 'hard' = 'normal') {
  const S = CT.newGame({ difficulty, seed, histRivals: true, name: 'P', founder: 'Q' } as never) as GameState;
  const act = makeBot(S, 'bot');
  while (!S.gameOver && CT.gameYear(S) < year) { if (S.day % 30 === 1) act(); CT.step(S, 1); }
  return S;
}
const stateOf = (S: GameState) => JSON.stringify(JSON.parse(CT.serialize(S)).state);

describe('simulation properties', () => {
  it('is deterministic for a seed; shares stay within [0,1]; cash finite', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1e6 }), fc.constantFrom('easy' as const, 'normal' as const, 'hard' as const), (seed, diff) => {
        const A = playTo(seed, 1979, diff), B = playTo(seed, 1979, diff);
        expect(stateOf(A)).toBe(stateOf(B));
        expect(Number.isFinite(A.company.cash)).toBe(true);
        const sh = (A as unknown as { lastShares?: Record<string, Record<string, number>> }).lastShares || {};
        for (const sg of SEGMENTS) {
          const m = sh[sg.id] || {};
          const sum = Object.values(m).reduce((a, b) => a + b, 0);
          expect(sum).toBeLessThanOrEqual(1.01); // shares are rounded to 0.001 each
          for (const v of Object.values(m)) expect(v).toBeGreaterThanOrEqual(0);
        }
      }),
      { numRuns: 6 },
    );
  }, 120_000);

  it('replay(setup, log) rebuilds the same state', () => {
    const S = playTo(31337, 1986);
    expect(S.log.length).toBeGreaterThan(20);
    expect(CT.dispatch(S,{t:'series.create',name:'Delta'}).ok).toBe(true);
    const id=S.series!.find(x=>x.name==='Delta')!.id;
    expect(CT.dispatch(S,{t:'series.rename',id,name:'Gamma'}).ok).toBe(true);
    expect(CT.dispatch(S,{t:'roadmap',seriesId:id,date:S.day+365,name:'Gamma 1'}).ok).toBe(true);
    const R = CT.replay(S.setup!, S.log, S.day);
    expect(stateOf(R)).toBe(stateOf(S));
  }, 60_000);

  it('failed commands are not logged; slider drags on one day coalesce', () => {
    const S = CT.newGame({ difficulty: 'normal', seed: 1, histRivals: true, name: 'P', founder: 'Q' } as never) as GameState;
    expect(CT.dispatch(S, { t: 'research', cat: 'node', id: NODES[NODES.length - 1].id }).ok).toBe(false);
    expect(S.log.length).toBe(0);
    CT.dispatch(S, { t: 'rdBudget', v: 1000 });
    CT.dispatch(S, { t: 'rdBudget', v: 2000 });
    expect(S.log.length).toBe(1);
    expect(S.company.rdBudget).toBe(2000);
  });

  it('designSpeed scales monotonically across the top 10% crunch slider even at full lab equipShare', () => {
    const S = CT.newGame({ difficulty: 'normal', seed: 42, histRivals: true, name: 'P', founder: 'Q' } as never) as GameState;
    S.rnd!.staff = 10;
    S.company.rdBudget = 1_000_000;
    expect(CT.equipShare(S)).toBe(1);
    const sp250 = CT.designSpeed(S, 2.5, S.day);
    const sp270 = CT.designSpeed(S, 2.7, S.day);
    const sp285 = CT.designSpeed(S, 2.85, S.day);
    const sp300 = CT.designSpeed(S, 3.0, S.day);
    expect(sp270).toBeGreaterThan(sp250);
    expect(sp285).toBeGreaterThan(sp270);
    expect(sp300).toBeGreaterThan(sp285);
  });
});
