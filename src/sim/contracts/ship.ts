import type { ActiveContract } from '../../types/contracts';
import type { GameState } from '../../types/state';
import { credit, spend } from '../economy/spend';
import { royaltyRate } from '../research/actions';
import { contractPriceNow } from './pricing';

/** Pro-rata share of this SKU's warehouse for one contract (remaining units / total remaining on the SKU). */
export function stockShareFor(S: GameState, productId: number, reserve = 0): number {
  const cs = S.contracts;
  const prod = S.products.find((p) => p.id === productId);
  if (!cs || !prod) return 0;
  const avail = Math.max(0, prod.stock - reserve);
  const demand = cs.active.reduce((a, x) => a + (x.status === 'active' && x.productId === productId ? Math.max(0, x.unitsTotal - x.unitsDelivered) : 0), 0);
  return demand > avail && demand > 0 ? avail / demand : 1;
}

/**
 * T-28 (audit 058 #3): units a serial OEM deal must leave on the shelf each day for retail (the allocator's 25 % floor of
 * retail demand). Without it the contract drained the warehouse every morning, retail sold nothing for 120 days and the
 * chip was retired. Exclusive chips and chips not on sale keep no reserve.
 */
export function retailReserve(p: { status: string; avgSales: number; stock: number; retailHold?: boolean }, floor: number): number {
  if (p.status !== 'sale' || p.retailHold) return 0;
  return Math.min(Math.max(0, p.stock), Math.max(0, p.avgSales) * floor);
}

/** Ship warehouse stock to one active contract. Returns units shipped. */
export function shipOneContract(S: GameState, c: ActiveContract, share: number, reserve = 0): number {
  if (c.status !== 'active' || c.productId === undefined) return 0;
  const prod = S.products.find((p) => p.id === c.productId);
  if (!prod || prod.status === 'recalled') return 0;
  if (prod.status !== 'sale' && prod.status !== 'contract') return 0;
  const rem = Math.max(0, c.unitsTotal - c.unitsDelivered);
  const ship = Math.min(Math.max(0, prod.stock - reserve), rem * share, rem);
  if (ship <= 0) return 0;
  const unitPrice = contractPriceNow(c, prod.unitCost, S.day);
  const rev = ship * unitPrice;
  // Cost-plus: rad-hard screening / qualification of each chip is a real cost the buyer reimburses (in the price).
  const qual = c.kind === 'cost_plus' ? (c.qualCost || 0) * ship : 0;
  prod.stock -= ship;
  prod.sold += ship;
  prod.revenue += rev;
  prod.profit += ship * (unitPrice - prod.unitCost) - qual;
  prod.monthSold += ship;
  prod.dayUnits = (prod.dayUnits || 0) + ship;
  c.unitsDelivered += ship;
  credit(S, 'contract', rev);
  if (qual > 0) spend(S, 'contract_qual', qual);
  S.month.income.sales += rev;
  S.month.direct = (S.month.direct || 0) + rev;
  S.stats.contractUnits = (S.stats.contractUnits || 0) + ship;
  S.stats.contractRevenue = (S.stats.contractRevenue || 0) + rev;
  S.stats.contractProfit = (S.stats.contractProfit || 0) + ship * (unitPrice - prod.unitCost) - qual;
  if (S.x86 && S.x86.licensed && S.x86.royalty && rev > 0) spend(S, 'royalty', rev * S.x86.royalty);
  const rl = royaltyRate(S);
  if (rl > 0 && rev > 0) spend(S, 'royalty', rev * rl);
  S.stats.cpusSold += ship;
  S.stats.totalRevenue += rev;
  return ship;
}

/** Immediate warehouse delivery for every active contract on this SKU (used on bind/swap, not only at day end). */
export function shipProductContracts(S: GameState, productId: number): number {
  const cs = S.contracts;
  if (!cs) return 0;
  const share = stockShareFor(S, productId);
  let n = 0;
  for (const c of cs.active) {
    if (c.status === 'active' && c.productId === productId) n += shipOneContract(S, c, share);
  }
  return n;
}
