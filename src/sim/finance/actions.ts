import { credit } from '../economy/spend';
import type { GameState } from '../../types/state';
import { loanLimit } from '../economy/books';
import { fmtMoney } from '../format';
import { news } from '../tick/news';

export function takeLoan(S: GameState, a: number): { ok: boolean; reason?: string } {
  if (!Number.isFinite(a)) return { ok:false };
  a = Math.floor(a);
  const room = loanLimit(S) - S.company.debt;
  if (a <= 0) return { ok: false };
  if (a > room) return { ok: false, reason: 'limit' };
  S.company.debt += a;
  credit(S, 'loan', a);
  news(S, 'loan', { a: fmtMoney(a) });
  return { ok: true };
}

export function repayLoan(S: GameState, a: number): { ok: boolean; reason?: string } {
  if (!Number.isFinite(a)) return { ok:false };
  a = Math.min(Math.floor(a), S.company.debt, Math.max(0, S.company.cash));
  if (a <= 0) return { ok: false };
  S.company.debt -= a;
  credit(S, 'repay', -a);
  news(S, 'repay', { a: fmtMoney(a) });
  return { ok: true };
}
