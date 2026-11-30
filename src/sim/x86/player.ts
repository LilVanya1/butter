import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { spend } from '../economy/spend';
import { fmtMoney } from '../format';
import { rand } from '../math';
import { news } from '../tick/news';
import { x86Init, x86Mult, x86OpenRoute, x86Route, x86Share } from './bonus';
import { X86_CLOSED, X86_ROUTES } from '../../data/x86/events';

export function canLicenseX86(S: GameState): boolean {
  return !!x86OpenRoute(S, gameYf(S));
}

export function licenseX86(S: GameState): { ok: boolean; reason?: string; route?: string } {
  const r = x86OpenRoute(S, gameYf(S));
  if (!r) return { ok: false, reason: 'x86' };
  if (S.company.cash < r.fee) return { ok: false, reason: 'cash' };
  spend(S, r.id === 'clone' ? 'legal' : 'royalty', r.fee);
  const x = S.x86!;
  x.licensed = true;
  x.route = r.id;
  x.since = S.day;
  x.share = r.share;
  x.royalty = r.royalty;
  if (r.id === 'clone') x.suit = { start: S.day, verdict: S.day + Math.round(720 + rand(S) * 720), next: S.day + 120 };
  news(S, 'x86_got_' + r.id, { fee: fmtMoney(r.fee), r: Math.round(r.royalty * 100), legal: fmtMoney(r.legalM || 0) }, 'good');
  return { ok: true, route: r.id };
}

export function x86Monthly(S: GameState, yf: number): void {
  const x = S.x86;
  if (!x) return;
  x.told = x.told || [];
  x.failed = x.failed || [];
  function tell(k: string, p?: Record<string, string | number>, t?: string) {
    if (x!.told.indexOf(k) < 0) { x!.told.push(k); news(S, k, p || {}, t || 'chronicle'); }
  }
  X86_ROUTES.forEach((r) => {
    if (yf >= r.from && yf < r.to && (!r.needs || x.fired.indexOf(r.needs) >= 0) && !x.licensed)
      tell('x86_open_' + r.id, { fee: fmtMoney(r.fee), r: Math.round(r.royalty * 100) }, 'tip');
    if (yf >= r.to && x.told.indexOf('x86_open_' + r.id) >= 0 && !x.licensed) tell('x86_close_' + r.id);
  });
  if (yf >= X86_CLOSED) tell('x86_closed');
  const s = x.suit;
  if (x.licensed && x.route === 'clone' && s && !s.done) {
    spend(S, 'legal', x86Route('clone')!.legalM || 0);
    if (S.day >= s.next && S.day < s.verdict) { s.next = S.day + Math.round(150 + rand(S) * 150); s.n = (s.n || 0) + 1; news(S, 'x86_suit', { n: s.n + 1 }, 'warn'); }
    if (S.day >= s.verdict) {
      s.done = true;
      const roll = rand(S);
      if (roll < 0.5) { x.share = 0.55; news(S, 'x86_suit_win', {}, 'good'); }
      else if (roll < 0.82) { const lump = 40e6; spend(S, 'legal', lump); x.royalty = 0.03; news(S, 'x86_suit_settle', { fee: fmtMoney(lump), r: 3 }, 'warn'); }
      else { x.licensed = false; x.route = null; x.share = 0; x.failed.push('clone'); news(S, 'x86_suit_lose', {}, 'bad'); }
    }
  }
}

export { x86Mult, x86Share, x86Init };
