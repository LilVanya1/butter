// 0.0.5b profit-maximising auto allocation of production lines (lines set to 0 = auto).
// Every open chip is a list of "slices" of daily demand, each with a margin per unit:
//   retail  — sellable units/day at (price − unit cost − royalties), saturates at the market's demand for the chip
//   contract — quota/day at (contract price − unit cost + penalty/reputation premium + no sales overhead), capped at quota
// Lines are handed out in small steps to the chip whose next unit earns the most per line (water-filling). A contract that
// is behind schedule is mandatory: it goes first, up to its quota. Pinned lines (p.lines, c.lines) are respected as given.
import { WAFERS_PER_LINE_MONTH } from '../../data/economy';
import type { ActiveContract } from '../../types/contracts';
import type { GameState, Product } from '../../types/state';
import { effectiveFoundryLines, fablessWaferMult } from '../foundry/actions';
import { royaltyRate } from '../research/actions';
import { AHEAD_SLACK_DAYS, contractAheadDays, perLineGood } from './alloc';
export { contractAheadDays };

export const DIRECT_OVERHEAD_EXEMPT = 0.7;
const OVERHEAD_SHARE = 0.05;
const STEP = 0.25;
/** Tuned with tests/lines-compare.ts: cover = days of stock to hold, floor = share of retail demand always served. */
export const TUNE = { penalty: 0.08, rep: 0.04, cover: 25, floor: 0.25 };

let legacy = false;
/** Test/balance hook: switch to the pre-0.0.5b allocator. */
export function setLegacyAuto(v: boolean): void { legacy = v; }
export function isLegacyAuto(): boolean { return legacy; }

export type Why = 'priority' | 'profit' | 'saturated' | 'unprofitable' | 'pinned';
/** prio: 2 = contract behind schedule, 1 = retail floor or contract within the slack, 0 = by margin (T-28). */
export interface Slice { kind: 'retail' | 'contract'; id: number; units: number; margin: number; base: number; must: boolean; prio?: number; lines: number; why: Why; ahead?: number }
export interface ChipPlan { p: Product; perLine: number; slices: Slice[]; auto: number }

const open = (p: Product) => p.status === 'sale' || p.status === 'contract';


/**
 * T-28 (audit 058 #5): a contract is an obligation, not just another margin slice. Before, it only became mandatory
 * once 10 % behind schedule, so in 2016 a $16 OEM deal sat at 0 lines for most of a year next to $170-margin retail
 * chips. Now its quota is mandatory unless it is more than AHEAD_SLACK_DAYS ahead of schedule.
 */
function contractPrio(S: GameState, c: ActiveContract): number {
  const a = contractAheadDays(S, c);
  // T-30: allocation runs at the start of the day, so a contract less than a day ahead is behind by tonight unless it runs
  // today (chaos fuzz s22: a fresh $8 contract at 0 days ahead lost all lines to a richer one 0.7 days ahead).
  return a < 1 ? 2 : a < AHEAD_SLACK_DAYS ? 1 : 0;
}

/** T-30: among contracts that are (about to be) behind, the most overdue runs first, not the richest. */
function urgency(S: GameState, c: ActiveContract): number {
  return Math.max(-1e5, Math.min(1, contractAheadDays(S, c)));
}

type Raw = Slice & { backlog?: number; leftDays?: number; quota?: number };

/** Spend existing warehouse stock on slices (must-contracts first, then by margin) so a fully covered contract asks for 0 lines. */
function applyStock(p: Product, raw: Raw[]): Slice[] {
  const slices = sorted(raw);
  let stock = Math.max(0, p.stock);
  for (const s of slices) {
    if (s.kind === 'contract') {
      const rem = s.backlog || 0;
      const take = Math.min(stock, rem);
      stock -= take;
      const leftRem = rem - take;
      if (leftRem <= 1e-9) {
        s.units = 0;
        s.why = 'saturated';
      } else {
        const left = s.leftDays || 30;
        const quota = s.quota || 0;
        s.units = Math.min(leftRem, Math.max(quota, leftRem / left) * 1.05);
      }
    } else {
      const want = TUNE.cover * Math.max(0, s.units);
      const take = Math.min(stock, want);
      stock -= take;
      const refill = (want - take) / 20;
      s.units = Math.max(0, s.units - (s.units > 0 ? take / TUNE.cover : 0)) + refill;
    }
  }
  return slices;
}

export function chipSlices(S: GameState, p: Product): Slice[] {
  const rl = royaltyRate(S) + (S.x86?.licensed && S.x86.royalty ? S.x86.royalty : 0);
  const out: Raw[] = [];
  const good = p.dpw * p.yield;
  const premiumPerDie = S.setup?.economy === 2 && S.foundry?.bizModel === 'fabless' && good > 0
    ? p.waferCost * (fablessWaferMult(S, p) - 1) / good : 0;
  const cost = p.unitCost + premiumPerDie;
  if (p.status === 'sale') {
    const m = p.price * (1 - rl) - cost;
    const d = Math.max(0, p.avgSales);
    // shelf presence: a chip that sells out for ~4 months is dropped by the market, so a profitable chip keeps a floor of its demand
    const floor = m > 0 ? d * TUNE.floor : 0;
    if (floor > 0) out.push({ kind: 'retail', id: p.id, units: floor, margin: m, base: m, must: true, prio: 1, lines: 0, why: 'profit' });
    out.push({ kind: 'retail', id: p.id, units: d - floor, margin: m, base: m, must: false, lines: 0, why: 'profit' });
  }
  for (const c of S.contracts?.active || []) {
    if (c.status !== 'active' || c.productId !== p.id) continue;
    const rem = Math.max(0, c.unitsTotal - c.unitsDelivered);
    const quota = c.unitsTotal / Math.max(1, c.durationDays);
    const left = Math.max(30, c.endDay - S.day);
    const need = Math.min(rem, Math.max(quota, rem / left) * 1.05);
    const prio = contractPrio(S, c);
    const price = c.kind === 'cost_plus' ? p.unitCost * (1 + (c.costPlusMargin || 0.25)) : c.unitPrice;
    // premium: avoided breach fee + reputation, and no sales-organisation overhead on direct deals
    const premium = price * (TUNE.penalty * (c.strictSla ? 1.5 : 1) + TUNE.rep + OVERHEAD_SHARE * DIRECT_OVERHEAD_EXEMPT);
    const base = price * (1 - rl) - cost;
    out.push({ kind: 'contract', id: c.id, units: need, margin: base + premium, base, must: prio > 0, prio, lines: 0, why: 'profit', backlog: rem, leftDays: left, quota, ahead: urgency(S, c) });
  }
  return applyStock(p, out);
}

/** Order: mandatory contracts first, then by margin per unit. */
/** Within a priority level: overdue contracts by how far behind they are, everything else by margin per unit. */
function rank(s: Slice): number {
  return (s.prio || 0) >= 2 && s.ahead !== undefined ? 1e9 - s.ahead * 1e3 : s.margin;
}

function sorted<T extends Slice>(sl: T[]): T[] {
  return sl.slice().sort((a, b) => ((a.prio || 0) === (b.prio || 0) ? rank(b) - rank(a) : (b.prio || 0) - (a.prio || 0)));
}

export function planAuto(S: GameState, free: number, pinnedLines: (p: Product) => number): ChipPlan[] {
  const plans: ChipPlan[] = S.products.filter(open).map((p) => ({
    p, perLine: perLineGood(p), slices: chipSlices(S, p), auto: 0,
  }));
  // pinned lines serve the best slices first
  const cursor = new Map<number, number>();
  for (const pl of plans) {
    const units = pinnedLines(pl.p) * pl.perLine;
    cursor.set(pl.p.id, units);
  }
  const eligible = (pl: ChipPlan) => pl.p.lines === 0 && pl.perLine > 0;
  const current = S.setup?.economy === 2;
  let left = Math.max(0, free);
  const next = (pl: ChipPlan) => {
    let remaining = -(cursor.get(pl.p.id) || 0);
    for (const slice of pl.slices) {
      remaining += slice.units;
      if (remaining > 1e-9) return { slice, remaining };
    }
  };
  function assign(pl: ChipPlan, amount: number) {
    pl.auto += amount;
    cursor.set(pl.p.id, (cursor.get(pl.p.id) || 0) + amount * pl.perLine);
    left -= amount;
  }

  // Give each overdue chip a chance before filling the most urgent backlog.
  const behind = plans.filter(pl => eligible(pl) && next(pl)?.slice.prio === 2)
    .sort((a, b) => rank(next(b)!.slice) - rank(next(a)!.slice));
  for (const pl of behind) {
    if (left <= 1e-9) break;
    assign(pl, Math.min(STEP, left));
  }
  for (let round = 0; left > 1e-9 && (current || round < 4000); round++) {
    let best: ChipPlan | undefined;
    let bestPriority = 0, bestUrgency = 0, bestValue = 0;
    const step = Math.min(STEP, left);
    let amount = step;
    for (const pl of plans) {
      if (!eligible(pl)) continue;
      const offer = next(pl);
      if (!offer) continue;
      const { slice, remaining } = offer;
      const priority = slice.prio || 0;
      const urgency = priority === 2 ? -(slice.ahead ?? 0) : 0;
      const value = current ? Math.min(step * pl.perLine, remaining) * slice.margin : rank(slice);
      if (priority < bestPriority || (priority === bestPriority &&
        (urgency < bestUrgency || (urgency === bestUrgency && value <= bestValue)))) continue;
      best = pl;
      bestPriority = priority;
      bestUrgency = urgency;
      bestValue = value;
      // A full step has constant value until this slice runs out. Rebid the
      // last partial step separately. A pass consumes a slice or fills the pool.
      const steps = Math.max(1, Math.floor(remaining / (pl.perLine * STEP)));
      amount = current ? Math.min(left, steps * STEP) : step;
    }
    if (!best) break;
    assign(best, amount);
  }
  // attribute lines to slices (pinned first, then auto) for the UI
  for (const pl of plans) {
    let units = pinnedLines(pl.p) * pl.perLine + pl.auto * pl.perLine;
    const pinnedOnly = pl.p.lines > 0;
    for (const s of pl.slices) {
      const take = Math.min(s.units, units);
      units -= take;
      s.lines = pl.perLine > 0 ? take / pl.perLine : 0;
      s.why = s.margin <= 0 ? 'unprofitable' : pinnedOnly ? 'pinned' : s.must ? 'priority' : take >= s.units - 1e-9 ? (s.units > 0 ? 'saturated' : 'profit') : 'profit';
    }
  }
  return plans;
}

/** $ per line per month a slice earns at the margin (one more line on it). */
export function marginPerLineMonth(pl: { perLine: number }, s: { margin: number }): number {
  return pl.perLine * s.margin * 30;
}
export { WAFERS_PER_LINE_MONTH };

export interface LineEcon { kind: 'retail' | 'contract'; id: number; lines: number; perMonth: number; why: Why }

/** What the allocator sees right now, per retail chip and per contract (for tooltips). */
export function lineEconomics(S: GameState): { retail: Record<number, LineEcon>; contract: Record<number, LineEcon> } {
  const available = effectiveFoundryLines(S);
  const pool = S.setup?.economy === 2 ? available : Math.floor(available);
  const pinOf = (p: Product) => (p.lines || 0) + (S.contracts?.active || []).reduce((a, c) => a + (c.status === 'active' && c.productId === p.id ? c.lines || 0 : 0), 0);
  const pinned = S.products.filter(open).reduce((a, p) => a + pinOf(p), 0);
  const scale = S.setup?.economy === 2 && pinned > pool ? pool / pinned : 1;
  const plans = planAuto(S, Math.max(0, pool - pinned), p => pinOf(p) * scale);
  const out = { retail: {} as Record<number, LineEcon>, contract: {} as Record<number, LineEcon> };
  for (const pl of plans) for (const s of pl.slices) {
    const e: LineEcon = { kind: s.kind, id: s.id, lines: s.lines, perMonth: pl.perLine * s.base * 30, why: s.why };
    if (s.kind === 'retail') {
      const prev = out.retail[s.id];
      out.retail[s.id] = prev ? { ...e, lines: prev.lines + e.lines, why: prev.why === 'priority' ? 'priority' : e.why } : e;
    } else out.contract[s.id] = e;
  }
  return out;
}
