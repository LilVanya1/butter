import { START_STAFF } from '../../data/research';
import { HIST_COMPANIES } from '../../data/history/companies';
import { histChipsOf } from '../../data/history/chips';
import { MIN_SAVE_FORMAT, SAVE_FORMAT, VERSION } from '../../data/meta';
import { LEGACY_WORLD_INDEX } from '../../data/world';
import type { GameState } from '../../types/state';
import { yearFrac } from '../calendar';
import { initRival } from '../rivals/init';
import { x86Init } from '../x86/bonus';
import { achInit, migrateFun } from '../achievements';
import { initContracts } from '../contracts/init';
import { repriceLegacyTenders } from '../contracts/pricing';
import { initFoundry } from '../foundry/actions';
import { initPlatform } from '../platform/actions';
import { initRegulators } from '../regulators/actions';
import { initSeriesState, migrate6to7 } from '../series/actions';
import { FEATS } from '../../data/features';
import { MEMGENS } from '../../data/memgen';
import { PROCS } from '../../data/process';
import { repairProductFlags } from '../products/actions';

/**
 * 0.0.2b (format 3 → 4): new research categories. A 0.0.1b company implicitly had era memory, on-chip caches
 * and every production technology, so those are granted up to the current year; design-changing options
 * (RISC, deep pipeline, iGPU, SOI, 3D) are not. Projects already running keep the old schedule rule
 * (`realtimeFrom`); the action log starts at the load day and cannot replay the whole game.
 */
function migrate3to4(S: GameState): void {
  const y = yearFrac(S.day);
  const R = S.researched as GameState['researched'];
  R.mem = R.mem || {};
  R.feat = R.feat || {};
  R.proc = R.proc || {};
  MEMGENS.forEach((m) => { if (m.year <= y) R.mem[m.id] = true; });
  FEATS.forEach((f) => { if (f.year <= y && (!f.toggle || (f.id === 'fpu' && y >= 1991))) R.feat[f.id] = true; });
  PROCS.forEach((p) => { if (p.year <= y) R.proc[p.id] = true; });
  if (R.trans.CMOS || (R.trans.NMOS && y >= 1977)) R.trans.HMOS = true;
  if (R.pkg.LGA || (R.pkg.BGA && y >= 1999)) R.pkg.FC = true;
  S.realtimeFrom = S.day;
  S.logFrom = S.day;
  S.log = [];
}

/**
 * 0.0.3b (format 5): research is done by engineers. Running jobs were paid up front in 0.0.2b, so they finish at
 * the old fixed speed without engineers or materials; the company starts with the standard R&D team.
 */
function migrate4to5(S: GameState): void {
  S.researching = (S.researching || []).map((j) => ({ cat: j.cat, id: j.id, progress: j.progress, days: j.days, nominal: 0, mat: 0, matSpent: 0, ahead: 0, risk: 1, started: S.day, legacy: true }));
  const staff = START_STAFF;
  S.rnd = { staff, target: staff, queue: [], done: {}, royalties: [], auto: true };
}

/** 0.0.4b (format 6): contracts, platform & foundry state. */
function migrate5to6(S: GameState): void {
  initContracts(S);
  initPlatform(S);
  initFoundry(S);
  initRegulators(S);
}

export class SaveError extends Error {
  code?: string;
  version?: string;
}

export function serialize(S: GameState): string {
  const copy: Record<string, unknown> = {};
  Object.keys(S).forEach((k) => {
    if (k[0] !== '_') copy[k] = (S as unknown as Record<string, unknown>)[k];
  });
  // Keep the exact IEEE-754 value. Rounding cash to six significant digits on
  // reload can change whether an order clears and diverge from command replay.
  return JSON.stringify({ app: 'chip-tycoon', version: VERSION, format: SAVE_FORMAT, saved: Date.now(), state: copy });
}

export function deserialize(json: string | { app?: string; format?: number; version?: string; state?: GameState }): GameState {
  const o = typeof json === 'string' ? JSON.parse(json) as { app?: string; format?: number; version?: string; state?: GameState } : json;
  if (!o || o.app !== 'chip-tycoon' || !o.state || typeof o.state.day !== 'number' || !o.state.company) throw new SaveError('bad save');
  if ((o.format??1)>SAVE_FORMAT){
    const err=new SaveError('newer format');
    err.code='futureSave';
    err.version=o.version;
    throw err;
  }
  if ((o.format || 1) < MIN_SAVE_FORMAT) {
    const err = new SaveError('old save');
    err.code = 'oldSave';
    err.version = o.version || '1.x';
    throw err;
  }
  const S = o.state;
  S._events = [];
  if ((o.format || 1) < 3) { S.histRivals = false; S._legacy = o.version || '2.0'; }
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
  // 0.0.1b: многоядерность стала отдельным исследованием — сейвам ДО 0.0.1b (format < 3) после 2001 года выдаём её сразу.
  // (Раньше правило срабатывало на каждой загрузке: save/load после 2001 давал многоядерность бесплатно — нашёл fuzz.)
  if ((o.format || 1) < 3 && S.researched && S.researched.arch && !S.researched.arch.mc && (S.researched.arch.smt || yearFrac(S.day) >= 2001)) S.researched.arch.mc = true;
  if ((o.format || 1) < 4) migrate3to4(S);
  if ((o.format || 1) < 5 || !S.rnd) migrate4to5(S);
  if ((o.format || 1) < 6 || !S.contracts || !S.platform || !S.foundry || !S.reg) migrate5to6(S);
  if ((o.format || 1) < 7 || !S.series) migrate6to7(S);
  initSeriesState(S);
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
  // 0.0.3b/0.0.4b: keep achievement state; drop joke fields and pending scandals
  if (!S.fun) S.fun = achInit();
  migrateFun(S);
  repairProductFlags(S);
  repriceLegacyTenders(S);
  S.history = S.history || [];
  S.shareHist = S.shareHist || [];
  S.segStats = S.segStats || {};
  S.lastShares = S.lastShares || {};
  return S;
}
