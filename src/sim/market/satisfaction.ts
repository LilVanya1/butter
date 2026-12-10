// 0.0.5b user satisfaction (0..100): how buyers of consumer chips (desktop high/mid/low, laptop, mobile, game
// consoles) rate what they got for the money. It looks at
//   value — performance per dollar against the rival chips sold in the same segment right now,
//   era   — performance against what the era expects of that class (frontier × segment level),
//   fair  — price against the historical price of that class of chip in that year (segment anchor, 2026 $),
//   heat  — temperature, and battery-friendly power for laptops and phones,
//   rel   — reliability: heat incidents, recalls, strict validation.
// Satisfied users are free advertising: word of mouth nudges the brand and the chip's demand; unhappy ones do the
// opposite. Embedded, automotive, server and space chips are judged by contracts and SLAs, not by consumers.
import { CONTRACT_CLIENTS } from '../../data/contracts';
import { segById } from '../../data/lookup';
import type { SegmentId } from '../../types/ids';
import type { SatParts } from '../../types/satisfaction';
import type { GameState, Product } from '../../types/state';
import { FRONTIER } from '../../data/segments';
import { segAnchor } from '../design/price';
import { clamp, logInterp } from '../math';

export const CONSUMER_SEGS: readonly SegmentId[] = ['high', 'mid', 'low', 'laptop', 'mobile'];
const PORTABLE = new Set(['laptop', 'mobile']);
/** A console chip is judged like a gaming desktop part. */
const CONSOLE_SEG: SegmentId = 'mid';
const HIST_MAX = 240;

/**
 * T-28 (audit 058 #19): consumers appear with the personal computer — Altair kits (1975), the «1977 trinity» (Apple II,
 * PET, TRS-80) and the Atari VCS (1977). Before that a microprocessor went into calculators, terminals and controllers
 * bought by engineers, so there is nobody to be «satisfied».
 */
export const SAT_FROM = 1977;

/**
 * Expectations grow every month, not in steps when the next record chip ships: the era yardstick is the frontier curve
 * interpolated between record chips. With the step frontier an aging chip got happier as its price fell and then lost
 * 30+ points the day the 8080 came out.
 */
export function eraFrontier(yf: number): number {
  return logInterp(FRONTIER, yf);
}

const log2 = (x: number) => Math.log(Math.max(1e-6, x)) / Math.LN2;
const pct = (x: number) => clamp(Math.round(x), 0, 100);
/** 50 = what the market / era gives; ×2 better = 80, ×½ = 20. */
const rel50 = (ratio: number) => pct(50 + 30 * log2(ratio));

/** Consumer segment this chip is bought for (most of its retail demand), or undefined for non-consumer chips. */
export function consumerSegOf(p: Product): SegmentId | undefined {
  const w = p.segWant || {};
  let tot = 0, cons = 0, best: SegmentId | undefined, bw = 0;
  for (const k of Object.keys(w)) {
    const v = w[k] || 0;
    tot += v;
    if (!CONSUMER_SEGS.includes(k as SegmentId)) continue;
    cons += v;
    if (v > bw) { bw = v; best = k as SegmentId; }
  }
  return tot > 0 && cons >= tot * 0.5 ? best : undefined;
}

/** Rival perf-per-dollar in the segment (median), or the era's typical value when nobody sells there. */
function marketPpd(S: GameState, seg: SegmentId, yf: number): number {
  const xs: number[] = [];
  for (const r of S.rivals) {
    if (r.dead || r.entered === false) continue;
    for (const q of r.products) if (q.mainSeg === seg && q.price > 0 && q.perf > 0) xs.push(q.perf / q.price);
  }
  if (!xs.length) { const sg = segById(seg); return (eraFrontier(yf) * sg.perfRel) / Math.max(1, segAnchor(sg, yf)); }
  xs.sort((a, b) => a - b);
  return xs[Math.floor(xs.length / 2)];
}

export function satParts(S: GameState, p: Product, seg: SegmentId, yf: number, price = p.price): SatParts {
  const sg = segById(seg);
  const value = rel50((p.perf / Math.max(0.01, price)) / marketPpd(S, seg, yf));
  const pr = p.perf / Math.max(1e-9, eraFrontier(yf) * sg.perfRel);
  const era = rel50(pr);
  // the historical price of this class of chip in its year (segment anchor, scaled by how far above/below the class it is)
  const fair = rel50((Math.max(1, segAnchor(sg, yf)) * Math.pow(clamp(pr, 0.4, 2.5), 0.5)) / Math.max(0.01, price));
  const thermal = pct(100 - Math.max(0, p.temp - 65) * 2.5);
  const battery = pct(100 * clamp(1.5 - 0.5 * (p.power / sg.powHalf), 0, 1));
  const heat = PORTABLE.has(seg) ? Math.min(thermal, battery) : thermal;
  const rel = p.status === 'recalled' ? 0 : pct(40 + 50 * clamp(p.rep, 0, 1.2) - 8 * (p.incidents || 0) + (p.spec?.strictVal ? 8 : 0));
  return { value, era, fair, heat, rel };
}

export function satScore(parts: SatParts, seg: SegmentId): number {
  const w = PORTABLE.has(seg) ? [0.3, 0.15, 0.15, 0.25, 0.15] : [0.35, 0.2, 0.2, 0.1, 0.15];
  return pct(parts.value * w[0] + parts.era * w[1] + parts.fair * w[2] + parts.heat * w[3] + parts.rel * w[4]);
}

/** Console deals: the console maker sets the price, gamers judge the chip against its era. */
function consoleWeight(S: GameState, p: Product): number {
  let w = 0;
  for (const c of S.contracts?.active || []) {
    if (c.status !== 'active' || c.productId !== p.id || CONTRACT_CLIENTS[c.clientId]?.sector !== 'console') continue;
    w += c.unitsTotal / Math.max(1, c.durationDays / 30);
  }
  return w;
}

/** Word of mouth on a chip's demand: ±12 % at the extremes, neutral at 50 or before any reviews. */
export function satDemandMult(p: Pick<Product, 'sat'>): number {
  return p.sat === undefined ? 1 : 1 + 0.12 * clamp((p.sat - 50) / 50, -1, 1);
}

/** Monthly: rate every consumer chip that reached buyers this month, then the company; word of mouth → brand. */
export function satisfactionMonthly(S: GameState, yf: number): void {
  if (yf < SAT_FROM) return;
  let wSum = 0, vSum = 0, allUnits = 0, consoleUnits = 0;
  for (const p of S.products) {
    allUnits += p.monthSold || 0;
    const cw = consoleWeight(S, p);
    const seg = cw > 0 ? CONSOLE_SEG : p.monthSold > 0 ? consumerSegOf(p) : undefined;
    if (!seg) {
      if (p.sat !== undefined && p.status === 'recalled') { p.sat = 0; p.satParts = { ...(p.satParts as SatParts), rel: 0 }; }
      continue;
    }
    const parts = satParts(S, p, seg, yf);
    if (cw > 0) { parts.value = 50; parts.fair = 50; } // price is the console maker's business
    const target = satScore(parts, seg);
    p.sat = p.sat === undefined || p.satSeg !== seg ? target : pct(p.sat + (target - p.sat) * 0.25);
    p.satSeg = seg;
    p.satParts = parts;
    const w = cw > 0 ? cw : p.monthSold;
    if (cw > 0) consoleUnits += cw;
    wSum += w;
    vSum += w * p.sat;
  }
  const st = S.sat || (S.sat = { hist: [] });
  if (wSum <= 0) return;
  st.v = pct(vSum / wSum);
  st.hist.push({ day: S.day, v: st.v });
  if (st.hist.length > HIST_MAX) st.hist.splice(0, st.hist.length - HIST_MAX);
  // Free advertising: up to ±0.5 brand a month, scaled by how much of the business is consumer-facing.
  const share = clamp(wSum / Math.max(1, allUnits + consoleUnits), 0, 1);
  S.company.brand = clamp(S.company.brand + 0.5 * share * clamp((st.v - 50) / 50, -1, 1), 0, 100);
}
