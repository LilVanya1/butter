import type { GameState, Product } from '../../types/state';
import { effectiveFoundryLines } from '../foundry/actions';
import { news } from '../tick/news';

export function prodById(S: GameState, id: number): Product | undefined {
  return S.products.filter((x) => x.id === id)[0];
}

export function setPrice(S: GameState, id: number, price: number): void {
  const p = prodById(S, id);
  if (p && price > 0) p.price = Math.round(price * 100) / 100;
}

export function setLines(S: GameState, id: number, n: number): void {
  const p = prodById(S, id);
  const cap = Math.floor(effectiveFoundryLines(S));
  if (p) p.lines = Math.max(0, Math.min(cap, Math.round(+n || 0)));
}

/** A chip still owed to an OEM contract leaves the shelf but keeps being made for the customer. */
export function boundToContract(S: GameState, id: number): boolean {
  return (S.contracts?.active || []).some((c) => c.status === 'active' && c.productId === id);
}

export function discontinue(S: GameState, id: number): void {
  const p = prodById(S, id);
  if (p && p.status === 'sale') { p.status = boundToContract(S, id) ? 'contract' : 'disc'; news(S, 'discontinued', { name: p.name }); }
}

export function resume(S: GameState, id: number): void {
  const p = prodById(S, id);
  if (p && (p.status === 'disc' || (p.status === 'contract' && !(S.contracts?.active || []).some((c) => c.status === 'active' && c.productId === id && (c.kind === 'exclusive' || c.kind === 'semi_custom'))))) { p.status = 'sale'; p.noSaleDays = 0; news(S, 'resumed', { name: p.name }); }
}

export function deleteProduct(S: GameState, id: number): void {
  const p = prodById(S, id);
  if (p && p.status !== 'sale' && p.status !== 'contract') S.products = S.products.filter((x) => x.id !== id);
}

export function badges(S: GameState, p: Product): string[] {
  const b: string[] = [];
  if (p.status === 'recalled') b.push('recalled');
  else if (p.status === 'contract') b.push('contract');
  else if (p.status === 'disc') b.push('disc');
  else if (p.stock < 1 && p.avgSales > 0.5) b.push('oos');
  else b.push('sale');
  const age = (S.day - p.launch) / 365;
  if (p.sold >= 10e6 || p.peakShare >= 0.35) b.push('legendary');
  else if (p.sold >= 1e6 || (age >= 8 && p.sold >= 100000)) b.push('classic');
  if (p.status === 'sale' && p.heatLevel > 0) b.push('hot' + p.heatLevel);
  return b;
}
