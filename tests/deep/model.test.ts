// Model-based fuzzing (fast-check fc.commands): random sequences of real player commands and day steps against the
// engine, with every invariant + the cash ledger checked after each step. fast-check shrinks a failure to the
// shortest sequence; it is written to tests/regress/ and replayed forever by regress.test.ts.
// FC_RUNS=5000 npx vitest run tests/deep/model.test.ts  (default 40 runs in the normal suite)
/* eslint-disable @typescript-eslint/no-explicit-any */
import { mkdirSync, writeFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import * as CT from '../../src/sim/index.ts';
import type { GameState } from '../../src/types/state.ts';
import { auditedDay, newAudited } from './harness.ts';
import { checkState } from './invariants.ts';
import { prng, randomCommand } from './policies.ts';
import { makeBot } from '../bot.ts';

interface Real { S: GameState; trace: string[] }
type Model = Record<string, never>;

class Dispatch implements fc.Command<Model, Real> {
  constructor(readonly k: number) {}
  check() { return true; }
  run(_m: Model, r: Real) {
    const c = randomCommand(r.S, prng(this.k));
    r.trace.push(JSON.stringify(c));
    CT.dispatch(r.S, c);
    const v = checkState(r.S, true);
    if (v.length) throw new Error(`after ${c.t}: ${v[0].rule} ${v[0].msg}`);
  }
  toString() { return `dispatch(${this.k})`; }
}
class Days implements fc.Command<Model, Real> {
  constructor(readonly n: number) {}
  check() { return true; }
  run(_m: Model, r: Real) {
    for (let i = 0; i < this.n && !r.S.gameOver; i++) {
      const v = auditedDay(r.S);
      if (v.length) throw new Error(`day ${r.S.day}: ${v[0].rule} ${v[0].msg}`);
    }
  }
  toString() { return `days(${this.n})`; }
}
class Bot implements fc.Command<Model, Real> {
  check() { return true; }
  run(_m: Model, r: Real) { makeBot(r.S, 'bot')(); }
  toString() { return 'strongTurn'; }
}

const cmds = [
  fc.integer({ min: 1, max: 2 ** 31 - 1 }).map((k) => new Dispatch(k)),
  fc.integer({ min: 1, max: 120 }).map((n) => new Days(n)),
  fc.constant(new Bot()),
];

const RUNS = +(process.env.FC_RUNS || 40);
const warmCache = new Map<string, string>();
function warm(seed: number, year: number): GameState {
  const key = seed + ':' + year;
  if (!warmCache.has(key)) {
    const S = newAudited(seed, 'normal');
    const bot = makeBot(S, 'bot');
    while (CT.gameYear(S) < year) { if (S.day % 30 === 1) bot(); CT.step(S, 1); }
    warmCache.set(key, CT.serialize(S));
  }
  const S = CT.deserialize(warmCache.get(key)!);
  S._ledger = [];
  return S;
}

describe('model-based fuzz over all player commands', () => {
  for (const year of [1971, 1982, 1996, 2012]) {
    it(`random command sequences keep every invariant (start ${year})`, () => {
      fc.assert(
        fc.property(fc.integer({ min: 1, max: 1000 }), fc.commands(cmds, { maxCommands: 60 }), (seed, seq) => {
          const S = year === 1971 ? newAudited(seed, 'normal') : warm(1 + (seed % 3), year);
          const real: Real = { S, trace: [] };
          try {
            fc.modelRun(() => ({ model: {}, real }), seq);
          } catch (e) {
            mkdirSync('tests/regress', { recursive: true });
            writeFileSync(`tests/regress/found-${year}-${Date.now()}.json`, JSON.stringify({ year, seed, seq: seq.toString(), trace: real.trace, error: String(e) }, null, 1));
            throw e;
          }
        }),
        { numRuns: Math.max(10, Math.round(RUNS / (year === 1971 ? 1 : 3))), seed: +(process.env.FC_SEED || 42) },
      );
      expect(true).toBe(true);
    }, 600_000);
  }

  it('rejects invalid staff targets and replays legacy null without firing staff', () => {
    const S = newAudited(538629, 'normal');
    CT.dispatch(S, { t: 'staff', v: 383, auto: false });
    const before = CT.serialize(S).replace(/"saved":\d+/, '');
    for (const v of [NaN, Infinity, -Infinity]) {
      expect(CT.dispatch(S, { t: 'staff', v, auto: true }).ok).toBe(false);
    }
    expect(CT.serialize(S).replace(/"saved":\d+/, '')).toBe(before);
    const legacy = JSON.parse(JSON.stringify([...S.log!, { d: S.day, c: { t: 'staff', v: NaN, auto: false } }]));
    const R = CT.replay(S.setup!, legacy, S.day);
    expect(R.rnd?.target).toBe(383);
    expect(R.rnd?.auto).toBe(false);
    expect(R.log).toEqual(legacy);
    CT.dispatch(R, { t: 'staff', v: 0 });
    expect(R.rnd?.target).toBe(0);
  });

  it('replay(setup, log) reproduces a fuzzed game bit for bit', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), (seed) => {
      const S = newAudited(seed, 'normal');
      const r = prng(seed);
      const bot = makeBot(S, 'bot');
      for (let d = 0; d < 900 && !S.gameOver; d++) {
        if (S.day % 30 === 1) bot();
        if (r() < 0.05) CT.dispatch(S, randomCommand(S, r));
        CT.step(S, 1);
      }
      const R = CT.replay(S.setup!, S.log!, S.day);
      const strip = (x: GameState) => CT.serialize(x).replace(/"saved":\d+/, '');
      expect(strip(R)).toBe(strip(S));
    }), { examples: [[538629]], numRuns: 1 + Math.max(5, Math.round(RUNS / 15)), seed: 7 });
  }, 600_000);
});
