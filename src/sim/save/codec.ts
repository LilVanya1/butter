import { HIST_COMPANIES } from '../../data/history/companies';
import { histChipsOf } from '../../data/history/chips';
import { MIN_SAVE_FORMAT, SAVE_FORMAT, VERSION } from '../../data/meta';
import { LEGACY_WORLD_INDEX } from '../../data/world';
import type { GameState } from '../../types/state';
import { yearFrac } from '../calendar';
import { initRival } from '../rivals/init';
import { x86Init } from '../x86/bonus';

export class SaveError extends Error {
  code?: string;
  version?: string;
}

export function serialize(S: GameState): string {
  const copy: Record<string, unknown> = {};
  Object.keys(S).forEach((k) => {
    if (k[0] !== '_') copy[k] = (S as unknown as Record<string, unknown>)[k];
  });
  return JSON.stringify({ app: 'chip-tycoon', version: VERSION, format: SAVE_FORMAT, saved: Date.now(), state: copy }, (_k, v) => {
    return (typeof v === 'number' && !Number.isInteger(v) && Number.isFinite(v)) ? +v.toPrecision(6) : v;
  });
}

export function deserialize(json: string | { app?: string; format?: number; version?: string; state?: GameState }): GameState {
  const o = typeof json === 'string' ? JSON.parse(json) as { app?: string; format?: number; version?: string; state?: GameState } : json;
  if (!o || o.app !== 'chip-tycoon' || !o.state || typeof o.state.day !== 'number' || !o.state.company) throw new SaveError('bad save');
  if ((o.format || 1) < MIN_SAVE_FORMAT) {
    const err = new SaveError('old save');
    err.code = 'oldSave';
    err.version = o.version || '1.x';
    throw err;
  }
  const S = o.state;
  S._events = [];
  if ((o.format || 1) < SAVE_FORMAT) { S.histRivals = false; S._legacy = o.version || '2.0'; }
  S.histRivals = !!S.histRivals;
  if (S.histRivals && !S.x86) x86Init(S, yearFrac(S.day));
  if (S.histRivals) {
    const yfNow = yearFrac(S.day);
    HIST_COMPANIES.forEach((c) => {
      if (c.exit <= yfNow || S.rivals.some((r) => r.id === c.id)) return;
      const r = initRival(S, Object.assign({ hist: true, lag: 0.3, prefix: '' }, c));
      histChipsOf(c.id).forEach((h) => { if (h.yf < yfNow - 3) r.chipPtr = (r.chipPtr || 0) + 1; });
      S.rivals.push(r);
    });
  }
  // 0.0.1b: многоядерность стала отдельным исследованием — старым сейвам после 2001 года выдаём её сразу.
  if (S.researched && S.researched.arch && !S.researched.arch.mc && (S.researched.arch.smt || yearFrac(S.day) >= 2001)) S.researched.arch.mc = true;
  S.events = S.events || [];
  S.news = S.news || [];
  // 0.0.1b: world events now have stable ids; old saves only stored an array index.
  S.events.forEach((e) => {
    if (!e.id && e.i != null && e.i >= 0 && e.i < LEGACY_WORLD_INDEX.length) e.id = LEGACY_WORLD_INDEX[e.i];
  });
  S.news.forEach((n) => {
    if (n.k === 'world' && n.p && n.p.id == null && n.p.i != null) {
      const i = Number(n.p.i);
      if (i >= 0 && i < LEGACY_WORLD_INDEX.length) n.p.id = LEGACY_WORLD_INDEX[i];
    }
  });
  S.history = S.history || [];
  S.shareHist = S.shareHist || [];
  S.segStats = S.segStats || {};
  S.lastShares = S.lastShares || {};
  return S;
}
