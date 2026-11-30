import { HIST_CHIPS } from '../../data/history/chips';
import { histCompany } from '../../data/history/companies';
import { X86_CLOSED, X86_EVENTS, X86_ROUTES } from '../../data/x86/events';
import type { X86Route } from '../../data/x86/types';
import type { GameState } from '../../types/state';

export function histNonX86(idx: number): boolean {
  const c = HIST_CHIPS[idx];
  return !!c && (c.flags.indexOf('n') >= 0 || c.yf < 1978);
}

export function x86Route(id: string): X86Route | undefined {
  return X86_ROUTES.filter((r) => r.id === id)[0];
}

export function x86OpenRoute(S: GameState, yf: number): X86Route | undefined {
  if (!S.x86 || S.x86.licensed) return undefined;
  const x = S.x86;
  return X86_ROUTES.filter((r) => yf >= r.from && yf < r.to && (!r.needs || x.fired.indexOf(r.needs) >= 0) && (x.failed || []).indexOf(r.id) < 0)[0];
}

export function x86Mult(S: GameState, share: number, yf: number, segId?: string): number {
  if (!S.x86 || !share) return 1;
  let lvl = 1;
  S.x86.fired.forEach((id) => {
    const e = X86_EVENTS.filter((x) => x.id === id)[0];
    if (e && e.lvl > lvl) lvl = e.lvl;
  });
  const fade = yf > 1998 ? Math.max(0.15, 1 - (yf - 1998) * 0.2) : 1;
  const seg = segId === 'emb' ? 0.3 : 1;
  return 1 + (lvl - 1) * fade * seg * share;
}

export function x86Share(S: GameState, id: string): number {
  if (!S.x86) return 0;
  if (id === 'you') return S.x86.licensed ? S.x86.share || 0.5 : 0;
  const c = histCompany(id);
  if (!c || !c.x86) return 0;
  if (id === 'amb' && S.x86.fired.indexOf('second') < 0) return 0;
  return c.x86;
}

export function x86Init(S: GameState, silentUpTo?: number): void {
  S.x86 = { fired: [], licensed: false, failed: [], told: [] };
  if (silentUpTo) {
    X86_EVENTS.forEach((e) => { if (e.y + (e.m - 1) / 12 <= silentUpTo) S.x86!.fired.push(e.id); });
    X86_ROUTES.forEach((r) => {
      if (silentUpTo >= r.from) S.x86!.told.push('x86_open_' + r.id);
      if (silentUpTo >= r.to) S.x86!.told.push('x86_close_' + r.id);
    });
    if (silentUpTo >= X86_CLOSED) S.x86.told.push('x86_closed');
  }
}
