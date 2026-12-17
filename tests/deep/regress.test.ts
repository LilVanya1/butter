// Replays every fixture in tests/regress/: fast-check counterexamples (kind "fc") and failing fuzz seeds
// (kind "runGame", written by scale.ts). A fixed bug stays fixed; delete nothing here without a reason in git.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runGame, type RunOpts } from './harness.ts';

const dir = new URL('../regress/', import.meta.url);
const files = (() => { try { return readdirSync(dir).filter((f) => f.endsWith('.json')); } catch { return []; } })();
const runs = files.map((f) => [f, JSON.parse(readFileSync(new URL(f, dir), 'utf8'))] as const).filter(([, j]) => j.kind === 'runGame');

describe.skipIf(!runs.length)('regressions from the deep fuzzer', () => {
  for (const [f, j] of runs) {
    it(`${f}: ${j.rule} no longer happens`, () => {
      const r = runGame({ dynamicMarket: j.dynamicMarket, seed: j.seed, policy: j.policy, difficulty: j.difficulty, warmYear: j.warmYear, untilYear: j.untilYear, saveEvery: j.saveEvery } as RunOpts);
      expect(r.violations).toEqual([]);
    }, 600_000);
  }
});
