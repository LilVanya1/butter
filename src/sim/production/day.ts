import { productionMix } from './grades';
import { crisisHoldingMult } from '../../data/crises';
import { WAFERS_PER_LINE_MONTH } from '../../data/economy';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { lineOpex } from '../economy/fab';
import { overheadDay } from '../economy/books';
import { spend } from '../economy/spend';
import { isLegacyAuto, planAuto } from './auto';
import { effectiveFoundryLines, fablessWaferMult, foundryDay } from '../foundry/actions';

/** Days of retail demand a chip may hold in stock before its (pinned) lines stop. */
export const STOCK_CAP_DAYS = 180;

export function productionDay(S: GameState): void {
  const yf = gameYf(S);
  const availLines = effectiveFoundryLines(S, yf);
  let linesFree = availLines;
  const perLineDay = WAFERS_PER_LINE_MONTH / 30;
  const active = S.products.filter((p) => p.status === 'sale' || p.status === 'contract');
  S.products.forEach((p) => { p.prodLines = 0; });
  const reservedById = new Map<number, number>();
  const remaining = new Map<number, number>();
  for (const c of S.contracts?.active ?? []) {
    if (c.status !== 'active' || c.productId === undefined) continue;
    const id = c.productId;
    reservedById.set(id, (reservedById.get(id) ?? 0) + (c.lines || 0));
    remaining.set(id, (remaining.get(id) ?? 0) + Math.max(0, c.unitsTotal - c.unitsDelivered));
  }
  const reserved = (id: number) => reservedById.get(id) ?? 0;
  // Pins never exceed the pool when the pool is whole; if it shrank (leased out, foundry shortage) all pins scale down together.
  const pinned = active.reduce((a, p) => a + p.lines + reserved(p.id), 0);
  const k = pinned > availLines ? availLines / pinned : 1;
  active.forEach((p) => {
    const fixed = (p.lines + reserved(p.id)) * k;
    if (fixed > 0) { p.prodLines = fixed; linesFree -= fixed; }
  });
  linesFree = Math.max(0, linesFree);
  const autos = active.filter((p) => p.lines === 0);
  if (!isLegacyAuto()) {
    const plans = planAuto(S, linesFree, (p) => (p.prodLines || 0));
    plans.forEach((pl) => { pl.p.prodLines = (pl.p.prodLines || 0) + pl.auto; });
  }
  const need = (isLegacyAuto() ? autos : []).map((p) => {
    const cRem = remaining.get(p.id) ?? 0;
    const target = p.status === 'sale' ? Math.max(p.avgSales * 60, cRem, 5) : cRem;
    const deficit = Math.max(0, target - p.stock);
    return Math.max(0, deficit / Math.max(1e-9, p.dpw * p.yield) / perLineDay / 20 - (p.prodLines || 0));
  });
  const totalNeed = need.reduce((a, b) => a + b, 0);
  if (totalNeed > 0) {
    const scale = Math.min(1, linesFree / totalNeed);
    autos.forEach((p, i) => { p.prodLines = (p.prodLines || 0) + need[i] * scale; });
  }
  // A pin is a ceiling, not an order to fill the warehouse forever: with half a year of demand (plus everything
  // still owed on contracts) in stock, the chip's lines idle and cost no wafers.
  active.forEach((p) => {
    const owed = remaining.get(p.id) ?? 0;
    const cap = STOCK_CAP_DAYS * (p.status === 'sale' ? Math.max(p.avgSales, 1) : 0) + owed;
    if (p.stock >= cap) p.prodLines = 0;
  });
  const fractions=productionMix(S,active);
  const shared=new Map<number,number>();
  const isFabless = S.foundry?.bizModel === 'fabless';
  let used = 0;
  active.forEach((p) => {
    // T-28 (audit 058 #18): «reduce lines» only for a pinned chip that is building now — not for one on auto or idle
    if ((p.prodLines || 0) <= 0 || p.lines <= 0) p.invWarn = false;
    if ((p.prodLines || 0) <= 0) return;
    const wafers = (p.prodLines || 0) * perLineDay;
    used += p.prodLines || 0;
    const good = wafers * p.dpw * p.yield;
    const source=p.gradeOf??p.id;
    if(fractions.has(p.id)) shared.set(source,(shared.get(source)??0)+good);
    else p.stock += good;
    const wfMult = isFabless ? fablessWaferMult(S, p, yf) : 1;
    spend(S, 'wafers', wafers * p.waferCost * wfMult + good * (p.atp || 0));
    p.invWarn = p.lines > 0 && p.stock > Math.max(p.avgSales, 1) * 120;
  });
  for(const p of active) {
    const share=fractions.get(p.id);
    if(share!==undefined) p.stock+=(shared.get(p.gradeOf??p.id)??0)*share;
  }
  S.fab.used = used;
  if (S.fab.lines > 0 && !isFabless) spend(S, 'fab', S.fab.lines * lineOpex(S));
  foundryDay(S, yf);
  spend(S, 'overhead', overheadDay(S));
  let inv = 0;
  S.products.forEach((p) => { inv += p.stock * p.unitCost; });
  S.inventoryValue = inv;
  spend(S, 'holding', inv * 0.0004 * crisisHoldingMult(S));
}
