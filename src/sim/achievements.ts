// Achievements and save-compat stubs. Joke gags, quirks, slogans, overclockers and scandal
// incidents from 0.0.3b were removed in 0.0.4b; old saves drop those fields on load.
import { ACHIEVEMENTS } from '../data/achievements';
import type { FunState, GameState, ResearchJob } from '../types/state';
import { news } from './tick/news';

export function achInit(): FunState {
  return { ach: {}, red: false, inc: null };
}

export function fun(S: GameState): FunState {
  if (!S.fun) S.fun = achInit();
  S.fun.inc = null;
  if (!S.fun.ach) S.fun.ach = {};
  return S.fun;
}

export function unlock(S: GameState, id: string): void {
  const F = fun(S);
  if (F.ach[id] !== undefined || !ACHIEVEMENTS[id]) return;
  F.ach[id] = S.day;
  news(S, 'fun_ach', { id }, 'good');
  S._events.push({ type: 'toast', k: 'toast_ach', p: { ach: id }, t: 'good' });
}

const JOKE_NEWS = new Set(['fun_gag', 'fun_quirk', 'fun_slogan', 'fun_oc']);

function isRemovedFunNews(k: string, p?: Record<string, string | number | undefined>): boolean {
  if (k === 'fun_ach') return !ACHIEVEMENTS[String(p?.id ?? '')];
  return JOKE_NEWS.has(k) || k.startsWith('fun_inc_') || k.startsWith('fun_res_');
}

/** Drop joke fields, pending scandals and joke news from a loaded save. Keep remaining achievements. */
export function migrateFun(S: GameState): void {
  const prev = S.fun;
  const ach: Record<string, number> = {};
  if (prev?.ach) {
    for (const [id, day] of Object.entries(prev.ach)) {
      if (ACHIEVEMENTS[id] && typeof day === 'number') ach[id] = day;
    }
  }
  S.fun = { ach, red: !!prev?.red, inc: null };
  if (S.news) S.news = S.news.filter((n) => !isRemovedFunNews(n.k, n.p));
}

/** Called at every month end. */
export function achMonthly(S: GameState): void {
  const F = fun(S);
  const c = S.company;
  const staff = S.rnd ? S.rnd.staff : 0;
  if (S.months.length >= 12 && !c.debt && S.months.slice(-12).every(m => m.net > 0)) unlock(S, 'independent');
  if ((S.contracts?.history.filter(x => x.status === 'completed').length ?? 0) >= 3) unlock(S, 'supplier');
  const sold = new Map<number, number>();
  for (const p of S.products) if (p.gradeOf !== undefined && p.sold >= 1000) {
    const n = (sold.get(p.gradeOf) ?? 0) + 1;
    sold.set(p.gradeOf, n);
    if (n === 3) unlock(S, 'portfolio');
  }
  if (S.stats.cpusDeveloped >= 1) unlock(S, 'first');
  if (S.stats.cpusDeveloped >= 10) unlock(S, 'ten');
  if (S.stats.totalRevenue >= 1e6) unlock(S, 'million');
  if (c.cash >= 1e9) unlock(S, 'billion');
  if (F.red && c.cash > 0) unlock(S, 'phoenix');
  if (staff >= 100) unlock(S, 'canteen');
  if (staff >= 1000) unlock(S, 'anthem');
  if (S.x86?.licensed) unlock(S, 'x86');
  if (S.rnd && S.rnd.royalties.length) unlock(S, 'borrowed');
}

/** Legacy command from 0.0.3b joke scandals: accepted and ignored so old logs still replay. */
export function resolveIncident(_S: GameState, _choice?: string): { ok: boolean; reason?: string } {
  return { ok: true };
}

export function achTech(S: GameState, j: ResearchJob, late: number): void {
  if ((j.ahead || 0) >= 2) unlock(S, 'pioneer');
  if (late >= 8) unlock(S, 'late');
}

export function achYear(S: GameState, y: number, pos: number): void {
  if (pos === 1) unlock(S, 'king');
  if (y >= 2000 && !S.gameOver) unlock(S, 'y2k');
}
