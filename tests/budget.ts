import type { Tender } from '../src/types/contracts.ts';
import { costPlusPrice } from '../src/sim/contracts/pricing.ts';

// Keep the original cheap-chip bots as controls. The alternative strategies
// still use the same 60 mm² area ceiling, price multipliers and cost floor.
export type Niche = 'volume_value' | 'industrial_stock' | 'volume_stock';

// Automatic production aims at a buffer. Discounting a sold-out chip only
// gives up margin, so reserve the deepest discount for a two-month surplus.
export function volumeFactor(stock: number, dailyDemand: number, maxDiscount = .28) {
  const days = dailyDemand > 0 ? stock / dailyDemand : stock > 0 ? 60 : 0;
  return 1 - maxDiscount * Math.min(1, Math.max(0, (days - 15) / 45));
}

export function retailScore(mode: Niche, perf: number, cost: number, today: number, inTwoYears: number) {
  // Avoid saturating the performance score at 37.5% of today's frontier
  // before the product has even entered development.
  return mode !== 'industrial_stock'
    ? Math.min(perf / today, 1) / Math.sqrt(cost)
    : Math.min(perf / inTwoYears, .55) / Math.pow(cost, .42);
}

type Deal = Pick<Tender, 'kind'|'qualCost'|'req'|'costPlusMargin'|'unitsTotal'|'durationDays'|'priceDown'|'maxNreShare'>;

// Estimate a steady delivery schedule. A winning score alone says nothing
// about covering qualification, a declining unit price or unfunded R&D.
export function dealContribution(t: Deal, cost: number, price: number, development = 0, share = 0) {
  const screened = t.kind === 'cost_plus';
  const unit = screened ? costPlusPrice(t, cost) :
    price * Math.pow(1 - Math.min(.5, Math.max(0, t.priceDown || 0)), t.durationDays / 730);
  const own = development * (1 - Math.min(t.maxNreShare, share));
  return (unit - cost - (screened ? t.qualCost || 0 : 0)) * t.unitsTotal - own;
}
