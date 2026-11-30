import type { GameState } from '../../types/state';

export function spend(S: GameState, cat: string, amount: number): void {
  S.company.cash -= amount;
  S.month.expense[cat] = (S.month.expense[cat] || 0) + amount;
}
