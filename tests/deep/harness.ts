// One audited game: steps day by day, checks every invariant, reconciles cash with the ledger to the cent,
// and every year verifies save → load → continue equality and the state schema.
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as CT from '../../src/sim/index.ts';
import type { DifficultyId } from '../../src/types/ids.ts';
import type { GameState } from '../../src/types/state.ts';
import { checkState, checkStep, snap, type Violation } from './invariants.ts';
import { makePolicy, type Policy } from './policies.ts';
import { stateSchema } from './schema.ts';

export interface RunOpts { dynamicMarket?: boolean; seed: number; policy: Policy; warmYear?: number; difficulty?: DifficultyId; untilYear?: number; saveEvery?: number; trait?: string; keep?: boolean; state?: GameState }
export interface RunResult { seed: number; policy: Policy; difficulty: DifficultyId; days: number; year: number; score: number; cash: number; end: string; violations: (Violation & { day: number })[]; commands: number }

export function newAudited(seed: number, difficulty: DifficultyId, trait = 'classic', dynamicMarket = false): GameState {
  const S = CT.newGame({ dynamicMarket, difficulty, seed, histRivals: true, name: 'Fuzz', founder: 'F', trait } as any);
  S._ledger = [];
  return S;
}

/** Steps one day with ledger + invariant checks. Returns violations (empty = fine). */
export function auditedDay(S: GameState): Violation[] {
  const prev = snap(S);
  const cash0 = S.company.cash;
  const inc0 = { ...S.month.income } as Record<string, number>;
  const monthLen = S.months.length;
  S._ledger = [];
  CT.step(S, 1);
  const out = [...checkState(S, false, prev), ...checkStep(prev, S)];
  const sum = S._ledger.reduce((a, e) => a + e[1], 0);
  const tol = 1e-7 * Math.max(1, Math.abs(cash0)) + 0.01;
  if (Math.abs(S.company.cash - cash0 - sum) > tol) out.push({ rule: 'ledger.cash', msg: `Δcash ${(S.company.cash - cash0).toFixed(2)} vs journal ${sum.toFixed(2)}` });
  // operating income buckets must match what the journal says came in from sales / contracts / foundry / IP
  if (S.months.length === monthLen) {
    const got: Record<string, number> = {};
    for (const [k, a] of S._ledger) got[k] = (got[k] || 0) + a;
    const dSales = (S.month.income.sales || 0) - (inc0.sales || 0);
    const want = (got.sales || 0) + (got.contract || 0);
    if (Math.abs(dSales - want) > 1e-6 * Math.max(1, want) + 0.01) out.push({ rule: 'ledger.income', msg: `income.sales +${dSales.toFixed(2)} vs journal ${want.toFixed(2)}` });
  }
  return out;
}

export function saveChecks(S: GameState, k = 60): Violation[] {
  const out: Violation[] = [];
  const txt = CT.serialize(S);
  const parsed = stateSchema.safeParse(JSON.parse(txt).state);
  if (!parsed.success) out.push({ rule: 'save.schema', msg: parsed.error.issues.slice(0, 3).map((i) => i.path.join('.') + ': ' + i.message).join('; ') });
  const strip0 = (x: string) => x.replace(/"saved":\d+/, '');
  if (strip0(CT.serialize(CT.deserialize(txt))) !== strip0(txt)) out.push({ rule: 'save.resaveStable', msg: 'load → save changes the file' });
  const A = CT.deserialize(txt);
  const B = CT.deserialize(txt);
  CT.step(A, k);
  CT.step(B, k);
  const a = CT.serialize(A).replace(/"saved":\d+/, ''), b = CT.serialize(B).replace(/"saved":\d+/, '');
  if (a !== b) out.push({ rule: 'save.roundtrip', msg: `two loads diverge after ${k} days` });
  return out;
}

export function runGame(o: RunOpts): RunResult {
  const difficulty = o.difficulty || 'normal';
  const S = newAudited(o.seed, difficulty, o.trait, o.dynamicMarket);
  // warm start: the strong bot builds a real company first, then the policy under test takes over (covers late eras)
  const strong = makePolicy(S, 'strong', o.seed);
  const chaos = makePolicy(S, o.policy, o.seed);
  const act = () => (o.warmYear && CT.gameYear(S) < o.warmYear ? strong() : chaos());
  const until = o.untilYear ?? 2000;
  const violations: RunResult['violations'] = [];
  const add = (vs: Violation[]) => { for (const v of vs) if (violations.length < 50) violations.push({ ...v, day: S.day }); };
  add(checkState(S));
  let lastSave = S.day;
  while (CT.gameYear(S) < until && !(S.gameOver && !S.endless)) {
    try { act(); } catch (e) { add([{ rule: 'command.throws', msg: String((e as Error).stack || e).slice(0, 300) }]); break; }
    add(checkState(S, true)); // commands must leave the state valid too
    try { add(auditedDay(S)); } catch (e) { add([{ rule: 'step.throws', msg: String((e as Error).stack || e).slice(0, 300) }]); break; }
    if (violations.length) break; // fail fast with the first day
    if (o.saveEvery && S.day - lastSave >= o.saveEvery) { lastSave = S.day; add(saveChecks(S)); if (violations.length) break; }
  }
  if (o.keep) o.state = S;
  return { seed: o.seed, policy: o.policy, difficulty, days: S.day, year: CT.gameYear(S), score: CT.score(S), cash: S.company.cash, end: S.gameOver?.reason || 'alive', violations, commands: S.log?.length || 0 };
}
