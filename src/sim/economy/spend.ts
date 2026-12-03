import type { GameState } from '../../types/state';

/** Every change of company cash goes through spend() or credit(); tests attach S._ledger to audit it to the cent. */
export function spend(S: GameState, cat: string, amount: number): void {
  S.company.cash -= amount;
  S.month.expense[cat] = (S.month.expense[cat] || 0) + amount;
  if (S._ledger) S._ledger.push([cat, -amount]);
}

/** Cash in (sales, contract revenue, loans, asset sales, NRE). Income buckets are updated by the caller. */
export function credit(S: GameState, cat: string, amount: number): void {
  S.company.cash += amount;
  if (S._ledger) S._ledger.push([cat, amount]);
}
