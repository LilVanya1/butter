import { fxMul } from '../founder';
// 0.0.3b research model: engineers instead of slots, soft historical years (HoI4-style «ahead of time» penalty,
// late-research bonus), costs paid as work progresses, schedule risk, maturity, licensing. Constants: data/research.ts.
import {
  ATTRITION_MONTH, ENGINEER_SALARY, EQUIP_MAX, EQUIP_MIN, EQUIP_PER_ENG_MONTH, HIRE_RATE, KNOWN_BONUS, LABOR_SHARE, OVER_CAP, OVER_EXP,
  PILOT_YEARS, PROTO_YEARS, SEVERANCE_YEARS, START_STAFF, aheadCost, aheadTime, lateCost, lateTime, riskSigma,
} from '../../data/research';
import type { TechCat } from '../../types/ids';
import type { GameState, ResearchJob, RndState } from '../../types/state';

import { clamp } from '../math';
import { spend } from '../economy/spend';
import { baseCost, findTech, techKey } from './catalog';

export function rnd(S: GameState): RndState {
  if (!S.rnd) S.rnd = { staff: START_STAFF, target: START_STAFF, queue: [], done: {}, royalties: [] };
  return S.rnd;
}

export interface TechQuote {
  /** historical year, first real chip, years ahead / late at `yf` */
  H: number; ship: number; ahead: number; late: number;
  timeMult: number; costMult: number; known: boolean;
  /** total expected cost (2026 $): labour + materials */
  total: number; labor: number; mat: number;
  days: number;
  /** engineers for full speed */
  nominal: number;
  sigma: number;
}

/** Price and schedule of a tech if started at `yf` (default: today). */
export function techQuote(cat: TechCat, id: string, yf: number): TechQuote {
  const { item } = findTech(cat, id);
  const H = item.year;
  const ship = item.ship ?? item.year;
  const ahead = Math.max(0, H - yf);
  const late = Math.max(0, yf - H);
  const known = item.ship !== undefined && item.ship > H && yf >= item.ship;
  const timeMult = aheadTime(ahead) * lateTime(late);
  const costMult = aheadCost(ahead) * lateCost(late) * (known ? KNOWN_BONUS : 1);
  const total = baseCost(cat, item) * costMult;
  const days = Math.max(30, Math.round((item.days || 30) * timeMult));
  const labor = total * LABOR_SHARE;
  const nominal = Math.max(1, labor / ENGINEER_SALARY / (days / 365));
  return { H, ship, ahead, late, timeMult, costMult, known, total, labor, mat: total - labor, days, nominal, sigma: riskSigma(ahead) };
}

/** p10–p90 duration range for a quote (lognormal schedule risk). */
export function etaRange(days: number, sigma: number): [number, number] {
  return [Math.round(days * Math.exp(-1.2816 * sigma)), Math.round(days * Math.exp(1.2816 * sigma))];
}

/** Productivity from the lab equipment fund (rdBudget per engineer per month). */
export function equipMult(S: GameState): number {
  const st = rnd(S).staff;
  if (st < 1) return EQUIP_MIN;
  return EQUIP_MIN + (EQUIP_MAX - EQUIP_MIN) * Math.min(1, S.company.rdBudget / (st * EQUIP_PER_ENG_MONTH));
}

/** Share of the equipment fund that is covered (0…1), also used by design teams. */
export function equipShare(S: GameState): number {
  const st = rnd(S).staff;
  return st < 1 ? 0 : Math.min(1, S.company.rdBudget / (st * EQUIP_PER_ENG_MONTH));
}

/** Engineers per job: queue order fills nominal teams first, the rest is spread up to the over-staffing cap. */
export function allocate(S: GameState): number[] {
  const jobs = S.researching;
  let left = rnd(S).staff;
  const out = jobs.map((j) => { if (j.legacy) return 0; const n = j.nominal || 1; const a = Math.min(left, n); left -= a; return a; });
  if (left > 0) {
    const capF = Math.pow(OVER_CAP, 1 / OVER_EXP); // staff ratio that reaches the speed cap
    const room = jobs.map((j, i) => (j.legacy ? 0 : Math.max(0, (j.nominal || 1) * capF - out[i])));
    const R = room.reduce((a, b) => a + b, 0);
    if (R > 0) jobs.forEach((_j, i) => { out[i] += Math.min(room[i], left * room[i] / R); });
  }
  return out;
}

export function jobSpeed(S: GameState, j: ResearchJob, staff: number): number {
  if (j.legacy) return 1;
  const n = j.nominal || 1;
  const r = staff / n;
  const base = r <= 1 ? r : Math.min(OVER_CAP, Math.pow(r, OVER_EXP));
  const fb = j.cat === 'node' || j.cat === 'trans' || j.cat === 'pkg' || j.cat === 'proc';
  return base * equipMult(S) * fxMul(S, fb ? 'resFab' : 'resDesign');
}

/** Visible completion target for an active research job (switches to true risk target once `days` is reached or delayed). */
export function jobTarget(j: ResearchJob): number {
  return j.delayed || j.progress >= j.days ? j.days * (j.risk || 1) : j.days;
}

/** Normalized completion fraction in [0, 1] matching the active target denominator. */
export function jobFrac(j: ResearchJob): number {
  return clamp(j.progress / Math.max(1e-9, jobTarget(j)), 0, 1);
}

/** Days left at the current staffing; never returns 0 while an active job remains unfinished. */
export function jobEta(S: GameState, j: ResearchJob, staff: number): number {
  const v = jobSpeed(S, j, staff);
  if (v <= 0) return Infinity;
  const rem = jobTarget(j) - j.progress;
  return rem <= 0 ? 1 : Math.max(1, Math.ceil(rem / v));
}

/** Engineers the current research needs for full speed. */
export function staffNeed(S: GameState): number {
  return S.researching.reduce((a, j) => a + (j.legacy ? 0 : j.nominal || 1), 0);
}

/** Maturity of a finished tech: 'proto' | 'pilot' | 'volume' (legacy and starting techs count as volume). */
export function maturity(S: GameState, cat: TechCat, id: string): 'proto' | 'pilot' | 'volume' {
  const d = rnd(S).done[techKey(cat, id)];
  // Co-development can start before the process has a completion date. It still needs bring-up.
  if (d === undefined && S.setup?.marketRules === 2 && cat === 'node'
      && S.researching.some(job => job.cat === cat && job.id === id)) return 'proto';
  if (d === undefined) return 'volume';
  const age = (S.day - d) / 365;
  return age < PROTO_YEARS ? 'proto' : age < PILOT_YEARS ? 'pilot' : 'volume';
}

/** Deterministic standard normal for a job, independent of the game RNG stream (so research never shifts market luck). */
export function jobNormal(seed: number, key: string, day: number): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  h = Math.imul(h ^ day, 0x85ebca6b) >>> 0;
  const u = () => { h = (h + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const u1 = Math.max(1e-9, u()), u2 = u();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Hidden delay factor (lognormal, mean-preserving, clamped 0.75…3). The luck of a tech is fixed per game (seed + tech),
 * not per start day, so restarting a topic or reloading cannot re-roll it; only sigma (how far ahead) changes.
 */
export function drawRisk(S: GameState, cat: TechCat, id: string, sigma: number): number {
  const z = jobNormal(S.setup?.seed ?? 1, techKey(cat, id), 0);
  return Math.min(3, Math.max(0.75, Math.exp(sigma * z - sigma * sigma / 2)));
}

/** Daily staff dynamics: hiring toward the target (lag), firing at once with severance; salaries. */
export function staffDay(S: GameState): void {
  const R = rnd(S);
  const tgt = Math.max(0, Math.round(R.target));
  if (R.staff < tgt) R.staff = Math.min(tgt, R.staff + Math.max(1, tgt * HIRE_RATE));
  else if (R.staff > tgt && R.auto !== false) R.staff = Math.max(tgt, R.staff - Math.max(0.2, R.staff * ATTRITION_MONTH / 30));
  else if (R.staff > tgt) {
    const fired = R.staff - tgt;
    spend(S, 'severance', fired * ENGINEER_SALARY * SEVERANCE_YEARS);
    R.staff = tgt;
  }
  const pay = R.staff * ENGINEER_SALARY * fxMul(S, 'salary') / 365;
  spend(S, 'staff', pay);
  S.stats.researchSpent += pay;
}


