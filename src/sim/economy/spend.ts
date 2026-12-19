import type { GameState } from '../../types/state';

// Reporting only. Include cash outflows such as principal repayments that are not P&L expenses.
function recordOutflow(S: GameState, cat: string, amount: number) {
  const days = S.outflows ??= [];
  let row = days[days.length - 1];
  if (!row || row.day !== S.day) {
    while (days.length && days[0].day <= S.day - 60) days.shift();
    row = { day: S.day, amounts: {} };
    days.push(row);
  }
  row.amounts[cat] = (row.amounts[cat] || 0) + amount;
}

/** Every change of company cash goes through spend() or credit(); tests attach S._ledger to audit it to the cent. */
export function spend(S: GameState, cat: string, amount: number): void {
  if (amount > 0) recordOutflow(S, cat, amount);
  S.company.cash -= amount;
  S.month.expense[cat] = (S.month.expense[cat] || 0) + amount;
  if (S._ledger) S._ledger.push([cat, -amount]);
}

/** Cash in (sales, contract revenue, loans, asset sales, NRE). Income buckets are updated by the caller. */
export function credit(S: GameState, cat: string, amount: number): void {
  if (amount < 0) recordOutflow(S, cat, -amount);
  S.company.cash += amount;
  if (S._ledger) S._ledger.push([cat, amount]);
}
