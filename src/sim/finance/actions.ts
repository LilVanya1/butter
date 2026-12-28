import { credit, spend } from '../economy/spend';
import type { GameState } from '../../types/state';
import { interestRate, loanLimit } from '../economy/books';
import { fmtMoney } from '../format';
import { news } from '../tick/news';

export const RELIEF_DAYS = 90;
export const RELIEF_INTERVAL = 365;

export function refinance(S: GameState) {
  const c = S.company;
  if (c.debt <= 0 || (c.reliefStart !== undefined && S.day < c.reliefStart + RELIEF_INTERVAL)) return {ok:false};
  c.reliefStart = S.day;
  return {ok:true};
}

// Each deferred dollar is refinanced for $1.10. Book the full cost as interest.
export function serviceDebt(S: GameState) {
  const c = S.company;
  if (c.debt <= 0) return;
  const due = c.debt * interestRate(S);
  const start = c.reliefStart;
  const deferred = start !== undefined && S.day > start && S.day <= start + RELIEF_DAYS ? due / 2 : 0;
  if (deferred) {
    const principal = deferred * 1.1;
    c.debt += principal;
    credit(S,'loan',principal);
  }
  spend(S,'interest',due + deferred * .1);
}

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
