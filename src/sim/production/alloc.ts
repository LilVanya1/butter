// 0.0.5b line allocation: ONE pool of lines (own fab, or foundry quota when fabless). Every manual reservation draws from it:
//   p.lines   — lines pinned to a chip for retail (0 = auto, the engine tops up to ~60 days of stock)
//   c.lines   — lines pinned to one OEM/contract order (0 = auto)
// A chip is built on  p.lines + Σ c.lines  of its contracts; its stock is shared by retail and those contracts.
import { WAFERS_PER_LINE_MONTH } from '../../data/economy';
import type { ActiveContract } from '../../types/contracts';
import type { GameState, Product } from '../../types/state';
import { affordableFoundryLines, effectiveFoundryLines } from '../foundry/actions';
import { lineCost } from '../economy/fab';

export type AllocRef = { kind: 'product' | 'contract'; id: number };

const activeContracts = (S: GameState): ActiveContract[] => (S.contracts?.active || []).filter((c) => c.status === 'active');

export function linePool(S: GameState): number {
  return Math.max(0, Math.floor(effectiveFoundryLines(S)));
}

const openProduct = (p: Product) => p.status === 'sale' || p.status === 'contract';

/** Whole lines pinned by retail products and contracts (optionally excluding one reservation). */
export function reservedLines(S: GameState, except?: AllocRef): number {
  let n = 0;
  for (const p of S.products) {
    if (!openProduct(p) || (except?.kind === 'product' && except.id === p.id)) continue;
    n += p.lines || 0;
  }
  for (const c of activeContracts(S)) {
    if (except?.kind === 'contract' && except.id === c.id) continue;
    n += c.lines || 0;
  }
  return n;
}

/** Largest value a stepper may take: pool minus everything pinned elsewhere. */
export function maxLinesFor(S: GameState, ref: AllocRef): number {
  return Math.max(0, linePool(S) - reservedLines(S, ref));
}

export function clampLines(S: GameState, ref: AllocRef, v: number): number {
  const n = Math.round(Number.isFinite(+v) ? +v : 0);
  return Math.max(0, Math.min(maxLinesFor(S, ref), n));
}

export interface LineBudget {
  pool: number; reserved: number; free: number;
  /** actual lines running last day (S.fab.used) that are not pinned = auto */
  auto: number;
  retail: { id: number; name: string; lines: number }[];
  contracts: { id: number; name: string; lines: number }[];
}

export function lineBudget(S: GameState): LineBudget {
  const pool = linePool(S);
  const retail = S.products.filter((p) => openProduct(p) && p.lines > 0).map((p) => ({ id: p.id, name: p.name, lines: p.lines }));
  const contracts = activeContracts(S).filter((c) => (c.lines || 0) > 0).map((c) => ({ id: c.id, name: c.clientName, lines: c.lines || 0 }));
  const reserved = Math.min(pool, retail.reduce((a, r) => a + r.lines, 0) + contracts.reduce((a, r) => a + r.lines, 0));
  const running = S.fab.used || 0;
  return { pool, reserved, free: Math.max(0, pool - reserved), auto: Math.max(0, Math.min(pool - reserved, running - reserved)), retail, contracts };
}

/** Good chips per day one line makes of this product. */
export function perLineGood(p: Product): number {
  return (WAFERS_PER_LINE_MONTH / 30) * Math.max(0, p.dpw || 0) * Math.max(0, p.yield || 0);
}

/** Days of quota the contract is ahead of a straight-line delivery schedule (negative = behind). */
export function contractAheadDays(S: GameState, c: ActiveContract): number {
  const quota = c.unitsTotal / Math.max(1, c.durationDays);
  const el = Math.max(0, S.day - c.signedDay);
  const pace = c.unitsTotal * Math.min(1, el / Math.max(1, c.durationDays));
  return (c.unitsDelivered - pace) / Math.max(1e-9, quota);
}

/** Days ahead of schedule a contract may coast on retail-first allocation before its quota becomes mandatory. */
export const AHEAD_SLACK_DAYS = 30;

/** Units/day the contract must ship to finish on time. */
export function contractQuota(c: ActiveContract): number {
  return c.unitsTotal / Math.max(1, c.durationDays);
}

export interface ContractLineInfo {
  quota: number; productQuota: number; perLine: number;
  /** suggested pin for this contract (its share of the lines the chip's contracts need) */
  needed: number;
  /** units/day the chip is currently built at */
  supply: number;
  under: boolean;
  /** T-28: days ahead of schedule (negative = behind) */
  ahead: number;
  /** T-28 (audit 058 #18): signed or launched today — the lines start at the next allocation; neither short nor covered */
  pending?: boolean;
}

export function contractLineInfo(S: GameState, c: ActiveContract): ContractLineInfo {
  const quota = contractQuota(c);
  const p = c.productId !== undefined ? S.products.find((x) => x.id === c.productId) : undefined;
  const ahead = contractAheadDays(S, c);
  if (!p) return { quota, productQuota: quota, perLine: 0, needed: 0, supply: 0, under: false, ahead };
  const mates = activeContracts(S).filter((x) => x.productId === p.id);
  const productQuota = mates.reduce((a, x) => a + contractQuota(x), 0);
  const perLine = perLineGood(p);
  const total = perLine > 0 ? Math.ceil(productQuota / perLine - 1e-9) : 0;
  const needed = perLine > 0 ? Math.min(maxLinesFor(S, { kind: 'contract', id: c.id }), Math.max(1, Math.ceil((total * quota) / Math.max(1e-9, productQuota) - 1e-9))) : 0;
  // Actual output, not theoretical pins: a pin that has not run (paused mid-day, or a stuck reservation)
  // must not light a green "quota covered" while 0 units have been delivered.
  const supply = (p.prodLines || 0) * perLine;
  // Far ahead of schedule the allocator lets the contract coast; that is not a shortage.
  // T-28 (audit 058 #18): the lines are allocated at the start of the next day — a contract signed (or a chip launched)
  // today is not «short of lines» yet.
  const fresh = S.day <= c.signedDay || S.day <= p.launch;
  const short = supply < productQuota * 0.95 && p.stock < productQuota * 30 && ahead < AHEAD_SLACK_DAYS;
  return { quota, productQuota, perLine, needed, supply, under: short && !fresh, ahead, pending: short && fresh };
}

/** A contract may need at most this many times the lines the company could run after spending all its cash on new lines. */
export const CAPACITY_BLOCK_MULT = 1.5;

export interface TenderCapacity {
  /** Units per day the contract asks for. */
  quota: number;
  /** Good dies per line per day for the bid chip. */
  perLine: number;
  /** Lines this contract alone needs. */
  linesNeeded: number;
  /** Lines all running contracts already need. */
  committed: number;
  /** Lines the company can run (own fab or foundry quota). */
  pool: number;
  /** Lines the company could run after spending all its cash on new lines. */
  reach: number;
  /** Units per day the uncommitted lines can make of this chip. */
  freeUnits: number;
  /** 'ok' fits the free lines; 'warn' needs more lines than are free; 'block' needs over CAPACITY_BLOCK_MULT× the reach. */
  level: 'ok' | 'warn' | 'block';
}

/** T-28 (audit 058 #9): what a tender needs per day against the lines the company can run. */
export function tenderCapacity(S: GameState, unitsTotal: number, durationDays: number, chip: { dpw: number; yield: number }): TenderCapacity {
  const quota = unitsTotal / Math.max(1, durationDays);
  const perLine = (WAFERS_PER_LINE_MONTH / 30) * Math.max(0, chip.dpw || 0) * Math.max(0, chip.yield || 0);
  const linesNeeded = perLine > 0 ? quota / perLine : Number.POSITIVE_INFINITY;
  let committed = 0;
  for (const c of activeContracts(S)) {
    const p = c.productId !== undefined ? S.products.find((x) => x.id === c.productId) : undefined;
    const pl = p ? perLineGood(p) : 0;
    if (pl > 0) committed += contractQuota(c) / pl;
  }
  const external = S.setup?.economy === 2 && S.foundry?.bizModel === 'fabless';
  const pool = external ? effectiveFoundryLines(S) : linePool(S);
  const free = Math.max(0, pool - committed);
  const lc = lineCost(S);
  const reach = external ? affordableFoundryLines(S) : pool + (lc > 0 ? Math.floor(Math.max(0, S.company.cash) / lc) : 0);
  const level = linesNeeded + committed > Math.max(1, reach) * CAPACITY_BLOCK_MULT ? 'block' : linesNeeded > free ? 'warn' : 'ok';
  return { quota, perLine, linesNeeded, committed, pool, reach, freeUnits: free * perLine, level };
}
