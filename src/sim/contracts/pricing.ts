// Contract price model (0.0.5b). Every tender has a reference price — what this buyer would pay for such a chip:
// the sourced historical deal price (CPI → 2026 $) or, for generated tenders, the cheapest comparable chip on the
// market minus the buyer's volume discount. Bids live in a narrow band [60 %, ceiling] with a fine step; the ceiling
// is the reference plus a small buyer-specific slack. Long supply agreements carry a yearly price-down.
import { CONTRACT_CLIENTS } from '../../data/contracts';
import { COST_PLUS_FEE_MAX, PRICE_REFS, PRICE_SLACK, PROC_DISCOUNT, PROC_DOWN } from '../../data/contract-prices';
import type { ActiveContract, Tender, TenderReq } from '../../types/contracts';
import type { GameState } from '../../types/state';
import { suggestPrice } from '../design/price';
import { yearFrac } from '../calendar';
import { cpi } from '../format';
import { clamp, logInterp } from '../math';

export const BID_FLOOR = 0.6;
const STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000];

/** Nominal dollars of `year` → constant 2026 dollars (game CPI table). */
export function toUsd2026(usd: number, year: number): number {
  return usd * (cpi(2026) / cpi(year));
}

export function sectorOf(clientId: string): string {
  return CONTRACT_CLIENTS[clientId]?.sector || 'pc';
}

/** Rad-hard / mil screening cost per chip for generated cost-plus tenders, 2026 $. */
export function qualCostAt(yf: number): number {
  return Math.round(logInterp([[1971, 12_000], [1985, 40_000], [1995, 150_000], [2005, 180_000], [2030, 120_000]], yf));
}

/** Cheapest chip on the market (rivals' current lineups, optionally your own retail SKUs at their recent low price)
 *  that meets the performance and roughly the power need. */
export function marketComparable(S: GameState, req: TenderReq, withPlayer = false): number | undefined {
  let best = Infinity;
  if (withPlayer) {
    for (const p of S.products) {
      if (p.status !== 'sale' || !(p.price > 0) || p.perf < req.minPerf || p.power > req.maxPower * 1.25) continue;
      best = Math.min(best, p.listLow ?? p.price);
    }
  }
  for (const r of S.rivals) {
    if (r.dead || r.entered === false) continue;
    for (const q of r.products) {
      if (!(q.price > 0) || q.perf < req.minPerf || q.power > req.maxPower * 1.25) continue;
      if (q.price < best) best = q.price;
    }
  }
  return Number.isFinite(best) ? best : undefined;
}

/** Smallest "nice" step ≥ 0.5 % of the reference price. */
export function priceStep(ref: number): number {
  const raw = Math.max(0.01, ref * 0.005);
  return STEPS.find((s) => s >= raw) || 10_000;
}

export interface PriceBand { ref: number; floor: number; ceil: number; step: number }

/** Legacy tenders (saves before 0.0.5b) have no refPrice: their old cap was ≈ 1.15 × the intended price. */
export function tenderRef(t: Pick<Tender, 'refPrice' | 'req'>): number {
  return t.refPrice && t.refPrice > 0 ? t.refPrice : t.req.maxPrice / 1.15;
}

export function priceBand(t: Pick<Tender, 'refPrice' | 'req'>): PriceBand {
  const ref = tenderRef(t);
  const step = priceStep(ref);
  const ceil = Math.max(step, Math.min(t.req.maxPrice, ref * 1.5));
  const floor = Math.min(ceil, Math.max(step, Math.round((ref * BID_FLOOR) / step) * step));
  return { ref, floor, ceil, step };
}

/** Band at bid time: an OEM buyer never pays more than an equivalent chip costs on the market right now — your own
 *  retail SKUs included (at their recent low, so a one-day price spike does not lift the cap). Custom silicon
 *  (semi-custom) and cost-plus have no market equivalent and keep the tender ceiling. */
export function bidBand(S: GameState, t: Pick<Tender, 'refPrice' | 'req' | 'kind' | 'clientId'>): PriceBand {
  const b = priceBand(t);
  if (t.kind === 'semi_custom' || t.kind === 'cost_plus') return b;
  const comp = marketComparable(S, t.req, true);
  if (comp === undefined) return b;
  const ceil = Math.max(b.step, Math.min(b.ceil, Math.round((comp * (1 + (PRICE_SLACK[sectorOf(t.clientId)] ?? 0.08))) / b.step) * b.step));
  return { ...b, ceil, floor: Math.min(b.floor, Math.max(b.step, Math.round((ceil * BID_FLOOR) / b.step) * b.step)) };
}

/** Clamp a bid into the band and snap it to the step; NaN / garbage → the reference price. */
export function snapBidPrice(t: Pick<Tender, 'refPrice' | 'req'>, p: number, band?: PriceBand): number {
  const b = band || priceBand(t);
  const v = Number.isFinite(p) ? p : b.ref;
  const snapped = Math.round(clamp(v, b.floor, b.ceil) / b.step) * b.step;
  return Math.round(clamp(snapped, b.floor, b.ceil) * 100) / 100;
}

export function snapBid(S: GameState, t: Pick<Tender, 'refPrice' | 'req' | 'kind' | 'clientId'>, p: number): number {
  return snapBidPrice(t, p, bidBand(S, t));
}

/** 1.0 at the reference price, up to 1.3 when undercutting, down to 0.7 above it. */
export function priceScoreOf(t: Pick<Tender, 'refPrice' | 'req'>, price: number): number {
  return clamp(tenderRef(t) / Math.max(0.01, price), 0.7, 1.3);
}

export function costPlusFee(t: { costPlusMargin?: number }): number {
  return clamp(t.costPlusMargin ?? 0.1, 0, COST_PLUS_FEE_MAX);
}

/** Cost-plus price of one chip: (production cost + qualification) × (1 + fee), never above the buyer's ceiling. */
export function costPlusPrice(t: { costPlusMargin?: number; qualCost?: number; req: TenderReq }, unitCost: number): number {
  return Math.min(t.req.maxPrice, (Math.max(0, unitCost) + (t.qualCost || 0)) * (1 + costPlusFee(t)));
}

/** Price of a shipped unit today: fixed price minus the contractual yearly price-down since deliveries started. */
export function contractPriceNow(c: ActiveContract, unitCost: number, day: number): number {
  if (c.kind === 'cost_plus') return costPlusPrice(c, unitCost);
  const years = Math.max(0, day - c.devDeadlineDay) / 365;
  return c.unitPrice * Math.pow(1 - clamp(c.priceDown || 0, 0, 0.5), years);
}

/** Reference price and ceiling for a historical tender opening now. */
export function histPricing(S: GameState, templateId: string, clientId: string, req: Omit<TenderReq, 'maxPrice'>, kind: Tender['kind'], yf: number): { refPrice: number; maxPrice: number; priceDown: number; qualCost?: number } {
  const pr = PRICE_REFS[templateId];
  const slack = PRICE_SLACK[sectorOf(clientId)] ?? 0.08;
  const full = { ...req, maxPrice: Infinity } as TenderReq;
  const comp = marketComparable(S, full);
  if (kind === 'cost_plus') {
    const qualCost = Math.round(pr ? toUsd2026(pr.usd, pr.year) : qualCostAt(yf));
    const chip = comp ?? suggestPrice(req.minPerf, 0, yf);
    const refPrice = Math.round((qualCost + chip * 0.5) * 1.1);
    return { refPrice, maxPrice: Math.round(refPrice * (1 + slack)), priceDown: 0, qualCost };
  }
  const hist = pr ? toUsd2026(pr.usd, pr.year) : suggestPrice(req.minPerf, 0, yf) * 0.8;
  // The buyer never pays more than an equivalent chip costs on the market (down to half the historical price).
  const ref = comp !== undefined ? Math.min(hist, Math.max(comp, hist * 0.5)) : hist;
  const refPrice = Math.round(ref * 100) / 100;
  return { refPrice, maxPrice: Math.round(refPrice * (1 + slack) * 100) / 100, priceDown: pr?.down ?? 0.08 };
}

/** Saves before 0.0.5b: open tenders carried caps 2–10× the market. Re-price them with today's model on load. */
export function repriceLegacyTenders(S: GameState): void {
  const cs = S.contracts;
  if (!cs) return;
  const yf = yearFrac(S.day);
  for (const t of cs.tenders) {
    if (t.status !== 'open' || t.refPrice) continue;
    if (t.templateId && PRICE_REFS[t.templateId]) {
      const { maxPrice: _drop, ...req } = t.req;
      const p = histPricing(S, t.templateId, t.clientId, req, t.kind, yf);
      Object.assign(t, { refPrice: p.refPrice, priceDown: p.priceDown, qualCost: p.qualCost });
      t.req.maxPrice = p.maxPrice;
      if (t.kind === 'cost_plus') t.costPlusMargin = costPlusFee(t);
      continue;
    }
    const slack = PRICE_SLACK[sectorOf(t.clientId)] ?? 0.08;
    if (t.kind === 'cost_plus') {
      t.qualCost = qualCostAt(yf);
      t.refPrice = Math.round((t.qualCost + (marketComparable(S, t.req) ?? suggestPrice(t.req.minPerf, 0, yf)) * 0.5) * 1.1);
      t.costPlusMargin = Math.min(0.1, t.costPlusMargin ?? 0.1);
    } else {
      const comp = marketComparable(S, t.req) ?? suggestPrice(t.req.minPerf, 0, yf);
      t.refPrice = Math.round(Math.min(t.req.maxPrice, comp * (PROC_DISCOUNT[t.clientId] ?? 0.85)) * 100) / 100;
      t.priceDown = PROC_DOWN[t.clientId] ?? 0.05;
    }
    t.req.maxPrice = Math.round(t.refPrice * (1 + slack) * 100) / 100;
  }
}
