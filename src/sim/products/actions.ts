import { isExclusiveContractKind } from '../contracts/eval';
import type { GameState, Product } from '../../types/state';
import { clampLines } from '../production/alloc';
import { MAX_CHIP_PRICE, validPrice } from './limits';
import { news } from '../tick/news';

export function prodById(S: GameState, id: number): Product | undefined {
  return S.products.filter((x) => x.id === id)[0];
}

export function setPrice(S: GameState, id: number, price: number): boolean {
  const p = prodById(S, id);
  if (!p || !validPrice(price)) return false;
  p.price = Math.round(price * 100) / 100;
  return true;
}

export function setLines(S: GameState, id: number, n: number): void {
  const p = prodById(S, id);
  if (p) p.lines = clampLines(S, { kind: 'product', id }, n);
}

/** A chip still owed to an OEM contract leaves the shelf but keeps being made for the customer. */
export function boundToContract(S: GameState, id: number): boolean {
  return (S.contracts?.active || []).some((c) => c.status === 'active' && c.productId === id);
}

export function exclusiveBound(S: GameState, id: number): boolean {
  return (S.contracts?.active || []).some((c) => c.status === 'active' && c.productId === id && isExclusiveContractKind(c.kind));
}

/** Remaining units still owed on this SKU (all active contracts combined). */
export function contractRemaining(S: GameState, id: number): number {
  return (S.contracts?.active || []).reduce((a, c) => a + (c.status === 'active' && c.productId === id ? Math.max(0, c.unitsTotal - c.unitsDelivered) : 0), 0);
}

export function canSellRetail(S: GameState, p: Product): boolean {
  if (p.status === 'recalled' || p.retailHold) return false;
  if (p.status === 'sale' || p.status === 'disc') return true;
  // Non-exclusive contract SKUs may sell leftover stock once contracts have taken their share.
  if (p.status === 'contract') return !exclusiveBound(S, p.id);
  return false;
}

/** On load: a 'contract' flag with no binding is a leftover from a derivative or a finished deal. */
export function repairProductFlags(S: GameState): void {
  const bound = new Set((S.contracts?.active || []).filter((c) => c.status === 'active' && c.productId !== undefined).map((c) => c.productId as number));
  for (const p of S.products) {
    // Earlier format-7 saves accepted prices large enough to overflow sales revenue.
    if (!validPrice(p.price)) p.price = p.price > MAX_CHIP_PRICE ? MAX_CHIP_PRICE : 0.01;
    if (p.pricePlan) p.pricePlan = p.pricePlan.filter(point => validPrice(point.price));
    if (p.status === 'contract' && !bound.has(p.id)) {
      p.status = 'sale';
      p.contractId = undefined;
      p.noSaleDays = 0;
    }
  }
  const ids = S.products.map((p) => p.id)
    .concat(S.projects.map((p) => p.id))
    .concat((S.series || []).map((s) => s.id))
    .concat((S.seriesPlan || []).map(x => x.id))
    .concat((S.lineups || []).map((l) => l.id));
  if (ids.length) S.nextId = Math.max(S.nextId || 1, Math.max(...ids) + 1);
}

export function discontinue(S: GameState, id: number): void {
  const p = prodById(S, id);
  if (p && p.status === 'sale') { p.status = boundToContract(S, id) ? 'contract' : 'disc'; news(S, 'discontinued', { name: p.name }); }
}

export function resume(S: GameState, id: number): void {
  const p = prodById(S, id);
  if (p && (p.status === 'disc' || p.retailHold || (p.status === 'contract' && !exclusiveBound(S, id)))) {
    p.status = 'sale'; p.noSaleDays = 0; p.retailHold = false;
    news(S, 'resumed', { name: p.name });
  }
}

export function deletionBlock(S: GameState, id: number) {
  const p = prodById(S, id);
  if (!p) return 'notFound';
  if (S.products.some(x => x.gradeOf === id)) return 'deleteGradesFirst';
  if (S.projects.some(x => x.spec.base === id)) return 'deleteProjectFirst';
  if (p.status === 'sale' || p.status === 'contract' || boundToContract(S, id)) return 'deleteActive';
}

export function deleteProduct(S: GameState, id: number) {
  const reason = deletionBlock(S, id);
  if (reason) return { ok: false, reason };
  // Keep the exhibit out of all active model lookups and drop its trading history.
  const removed = prodById(S,id)!;
  (S.museum ??= []).push({ ...removed, monthlyUnits: undefined, segWant: undefined, pricePlan: undefined });
  S.products = S.products.filter(x => x.id !== id);
  if (S.platform?.patchedIds) S.platform.patchedIds = S.platform.patchedIds.filter(pid => pid !== id);
  // Shipped derivatives remain independent products. Keep completed milestones as history.
  for (const x of S.products) if (x.spec.base === id) delete x.spec.base;
  for (const x of S.seriesPlan ?? []) if (x.projectId === id) delete x.projectId;
  return { ok: true };
}

/**
 * T-28 (audit 058 #19): «Legendary» used to need a 35 % peak share in any one segment for a single month — almost every
 * 1970s chip got it on day one, when a segment had two or three sellers. Now: two years at ≥ 40 % of its best segment
 * with at least a million sold (8080, 6502, Z80, 8088-class). Volume alone is not enough: after 2000 every mainstream
 * chip sells 10 M+, so a sales threshold made nearly every chip of a market leader a «legend».
 */
export const LEGEND_SHARE = 0.4;
export const LEGEND_MONTHS = 24;

export function badges(S: GameState, p: Product): string[] {
  const b: string[] = [];
  const bound = boundToContract(S, p.id);
  if (p.status === 'recalled') b.push('recalled');
  else if (p.status === 'contract' && exclusiveBound(S, p.id)) b.push('contract_only');
  else if (bound && (p.status === 'sale' || p.status === 'contract')) b.push('contract_retail');
  else if (p.status === 'contract') b.push('contract');
  else if (p.status === 'disc') b.push('disc');
  else if (p.stock < 1 && p.avgSales > 0.5) b.push('oos');
  else b.push('sale');
  const age = (S.day - p.launch) / 365;
  if ((p.domMonths || 0) >= LEGEND_MONTHS && p.sold >= 1e6) b.push('legendary');
  else if (p.sold >= 1e6 || (age >= 8 && p.sold >= 100000)) b.push('classic');
  if (p.status === 'sale' && p.heatLevel > 0) b.push('hot' + p.heatLevel);
  return b;
}
