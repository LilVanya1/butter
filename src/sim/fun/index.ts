// 0.0.3b «приколюхи»: gags, engineer quirks, slogans, overclockers, two opt-in incidents and cosmetic achievements.
// Everything random here is a hash of (fun seed, key) — the main RNG is never touched, so the rest of the
// simulation draws the same numbers. Only the incidents (a player choice, logged as a command) and the tiny
// overclocker bonus change gameplay numbers.
import { ACHIEVEMENTS, GAGS, OC_COOL, QUIRKS, SLOGANS } from '../../data/fun';
import type { FunState, GameState, Incident, ResearchJob } from '../../types/state';
import { gameYear } from '../calendar';
import { spend } from '../economy/spend';
import { fmtMoney } from '../format';
import { news } from '../tick/news';

export const INCIDENT_DAYS = 60;
export const INCIDENT_CHOICES: Record<Incident['id'], readonly string[]> = { fdiv: ['recall', 'keychain', 'ignore'], leak: ['viral', 'police', 'ignore'] };

export function funInit(seed: number): FunState {
  return { seed: seed >>> 0, ach: {}, gags: [], quirks: [], quirkAt: 0, ocAt: -1e9, inc: null, incDone: [], red: false };
}

export function fun(S: GameState): FunState {
  if (!S.fun) S.fun = funInit((S.setup?.seed ?? S.rng) ^ 0x5eed);
  return S.fun;
}

/** Deterministic [0, 1) from the fun seed and a key. */
export function fh(F: FunState, key: string): number {
  let h = (0x811c9dc5 ^ F.seed) >>> 0;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function unlock(S: GameState, id: string): void {
  const F = fun(S);
  if (F.ach[id] !== undefined || !ACHIEVEMENTS[id]) return;
  F.ach[id] = S.day;
  news(S, 'fun_ach', { id }, 'fun');
  S._events.push({ type: 'toast', k: 'toast_ach', p: { ach: id }, t: 'fun' });
}

function monthKey(S: GameState): string {
  return String(Math.floor(S.day / 30));
}

/** Called at every month end. */
export function funMonthly(S: GameState): void {
  const F = fun(S);
  const y = gameYear(S);
  const mk = monthKey(S);
  const c = S.company;
  // gags: one per month at most, each once per game, ≈ 90 % chance to show up inside its window
  for (let i = 0; i < GAGS.length; i++) {
    const g = GAGS[i];
    if (y < g[0] || y > g[1] || F.gags.includes(i)) continue;
    const p = Math.min(1, 2.5 / (12 * (g[1] - g[0] + 1)));
    if (fh(F, 'gag' + i + ':' + mk) < (y === g[1] ? p * 2 : p)) {
      F.gags.push(i);
      news(S, 'fun_gag', { i }, 'fun');
      break;
    }
  }
  // engineer quirks as the team grows
  const staff = S.rnd ? S.rnd.staff : 0;
  if (staff >= F.quirkAt * 1.4 + 10 && F.quirks.length < QUIRKS.length && fh(F, 'q' + mk) < 0.5) {
    F.quirkAt = staff;
    const free = QUIRKS.map((_, i) => i).filter((i) => !F.quirks.includes(i));
    const qi = free[Math.floor(fh(F, 'qi' + mk) * free.length)];
    F.quirks.push(qi);
    news(S, 'fun_quirk', { q: qi, n: Math.floor(fh(F, 'qn' + mk) * 10) }, 'fun');
    if (F.quirks.length >= 5) unlock(S, 'quirky');
  }
  // overclockers pick on your fastest chip on sale
  const sale = S.products.filter((p) => p.status === 'sale');
  if (y >= 1995 && sale.length && S.day - F.ocAt > 720 && fh(F, 'oc' + mk) < 0.06) {
    const best = sale.reduce((a, b) => (b.perf > a.perf ? b : a));
    F.ocAt = S.day;
    c.brand = Math.min(100, c.brand + 0.3);
    news(S, 'fun_oc', { name: best.name, pct: 20 + Math.floor(fh(F, 'ocp' + mk) * 60), cool: Math.floor(fh(F, 'occ' + mk) * OC_COOL.length), tail: Math.floor(fh(F, 'oct' + mk) * 5) }, 'fun');
    unlock(S, 'oc');
  }
  // incidents
  if (F.inc && S.day >= F.inc.until) resolveIncident(S, 'ignore');
  if (!F.inc && !S.gameOver) maybeIncident(S, F, y, mk, sale);
  // achievements that are plain state checks
  if (S.stats.cpusDeveloped >= 1) unlock(S, 'first');
  if (S.stats.cpusDeveloped >= 10) unlock(S, 'ten');
  if (c.cash >= 640e3 && c.cash < 650e3) unlock(S, 'k640');
  if (S.stats.totalRevenue >= 1e6) unlock(S, 'million');
  if (c.cash >= 1e9) unlock(S, 'billion');
  if (F.red && c.cash > 0) unlock(S, 'phoenix');
  if (sale.some((p) => p.heatLevel >= 3)) unlock(S, 'pan');
  if (sale.some((p) => Math.round(p.price * 100) === 6900 || Math.round(p.price * 100) === 42000)) unlock(S, 'nice');
  if (staff >= 100) unlock(S, 'canteen');
  if (staff >= 1000) unlock(S, 'anthem');
  if (S.x86?.licensed) unlock(S, 'x86');
  if (S.rnd && S.rnd.royalties.length) unlock(S, 'borrowed');
}

function maybeIncident(S: GameState, F: FunState, y: number, mk: string, sale: GameState['products']): void {
  if (!F.incDone.includes('fdiv') && y >= 1990 && y <= 2008) {
    const cand = sale.filter((p) => S.day - p.launch >= 180 && p.sold >= 20000 && p.revenue > 0);
    if (cand.length && fh(F, 'fdiv' + mk) < 0.04) {
      const p = cand.reduce((a, b) => (b.sold > a.sold ? b : a));
      const cost = Math.round(Math.min(p.revenue * 0.05, Math.max(0, S.company.cash) * 0.4 + p.revenue * 0.01));
      startIncident(S, { id: 'fdiv', pid: p.id, name: p.name, day: S.day, until: S.day + INCIDENT_DAYS, cost });
      return;
    }
  }
  if (!F.incDone.includes('leak') && y >= 2004 && S.projects.length && fh(F, 'leak' + mk) < 0.03) {
    const pr = S.projects[0];
    const cost = Math.round(Math.min(Math.max(0, S.company.cash) * 0.02, 20e6));
    startIncident(S, { id: 'leak', pid: pr.id, name: pr.name, day: S.day, until: S.day + INCIDENT_DAYS, cost });
  }
}

function startIncident(S: GameState, inc: Incident): void {
  const F = fun(S);
  F.inc = inc;
  F.incDone.push(inc.id);
  news(S, 'fun_inc_' + inc.id, { name: inc.name, cost: fmtMoney(inc.cost) }, 'fun');
  S._events.push({ type: 'incident', id: inc.id });
}

/** Player's answer to the pending incident (a logged command). Unanswered incidents resolve as 'ignore'. */
export function resolveIncident(S: GameState, choice: string): { ok: boolean; reason?: string } {
  const F = fun(S);
  const inc = F.inc;
  if (!inc) return { ok: false, reason: 'none' };
  if (!INCIDENT_CHOICES[inc.id].includes(choice)) return { ok: false, reason: 'choice' };
  const c = S.company;
  const p = S.products.find((x) => x.id === inc.pid);
  if (inc.id === 'fdiv') {
    if (choice === 'recall') { spend(S, 'recalls', inc.cost); c.brand = Math.min(100, c.brand + 3); unlock(S, 'recall'); }
    else if (choice === 'keychain') { spend(S, 'recalls', inc.cost * 0.15); c.brand = Math.max(0, c.brand - 2); if (p) p.rep *= 0.95; unlock(S, 'keychain'); }
    else { c.brand = Math.max(0, c.brand - 6); if (p) p.rep *= 0.85; unlock(S, 'feature'); }
  } else {
    if (choice === 'viral') { spend(S, 'marketing', inc.cost); c.brand = Math.min(100, c.brand + 2); }
    else if (choice === 'police') c.brand = Math.max(0, c.brand - 1);
    unlock(S, 'bar');
  }
  news(S, 'fun_res_' + inc.id + '_' + choice, { name: inc.name, cost: fmtMoney(choice === 'keychain' ? inc.cost * 0.15 : inc.cost) }, 'fun');
  F.inc = null;
  return { ok: true };
}

/** Campaign start: an absurd slogan. */
export function funCampaign(S: GameState): void {
  const F = fun(S);
  const i = Math.floor(fh(F, 'slogan' + S.day) * SLOGANS.length);
  news(S, 'fun_slogan', { i, c: S.company.name }, 'fun');
  S._events.push({ type: 'toast', k: 'toast_slogan', p: { i, c: S.company.name }, t: 'fun' });
}

/** Research finished: pioneer / late achievements. */
export function funTech(S: GameState, j: ResearchJob, late: number): void {
  if ((j.ahead || 0) >= 2) unlock(S, 'pioneer');
  if (late >= 8) unlock(S, 'late');
}

export function funYear(S: GameState, y: number, pos: number): void {
  if (pos === 1) unlock(S, 'king');
  if (y >= 2000 && !S.gameOver) unlock(S, 'y2k');
}
