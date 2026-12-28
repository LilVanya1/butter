import { useEffect, type ReactNode } from 'react';
import { create } from 'zustand';
import { setLang } from '../../i18n/lang';
import { newsText, toastText } from '../../i18n/news';
import { t } from '../../i18n/t';
import { autosave, isAutoSlot, loadSettings, loadSlot, saveSettings, slotInfo, step, type Settings } from '../../sim';
import { AUTO_SLOTS, SAVE_SLOTS } from '../../data/meta';
import type { DifficultyId } from '../../types/ids';
import type { DesignSpec } from '../../types/design';
import type { GameState, Logo } from '../../types/state';
import type { SimEvent } from '../../types/events';
import { engineListen, engineLoad, engineRun, engineMirror } from './engine';
import { attachTestBridge } from './testBridge';

import { configureDisplay } from '../display';
export const SPEEDS = [1, 3, 10, 40, 150];
export const TABS = ['overview', 'research', 'design', 'progress', 'products', 'contracts', 'market', 'marketing', 'factory', 'finance', 'news', 'catalog'] as const;

export interface Toast {
  id: number;
  text: string;
  cls: string;
}
export interface LogLine {
  day: number;
  text: string;
  t: string;
  /** source news item: re-rendered in the current language (switching ru/en must not leave old lines behind) */
  n?: import('../../types/events').NewsItem;
}

export interface Shell {
  screen: 'menu' | 'new' | 'game';
  settings: Settings;
  S: GameState | null;
  paused: boolean;
  speedIdx: number;
  tab: string;
  chartRange: 'year' | 'five' | 'all';
  newsFilter: string;
  prodFilter: 'all' | 'sale' | 'off';
  marketSeg: string;
  draft: DesignSpec | null;
  templates?: DesignSpec[];
  /** 0.0.6b: when true, changing clock/suffix updates draft.name from its series template automatically */
  draftAutoName: boolean;
  /** 0.0.6b: open Series creation / editing modal */
  seriesModal: { mode: 'create' | 'edit'; seriesId?: number } | null;
  prodView: 'list' | 'series';
  prodSeriesFilter: string;
  showHelp?:boolean;
  openProduct?:number;
  prodSearch: string;
  readNews?: Set<string>;
  logo: Logo;
  difficulty: DifficultyId;
  trait: string;
  modal: 'settings' | 'saves' | 'about' | 'confirm' | 'over' | null;
  /** T-28: open cash warning (auto-paused) with a one-click loan offer */
  cashAlert: { level: 'low' | 'negative' | 'final'; days: number } | null;
  /** T-28: requirements of the tender the current draft is designed for (Design tab panel) */
  tenderReq: { title: string; req: import('../../types/contracts').TenderReq; units: number } | null;
  confirmText: string;
  confirmYes: (() => void) | null;
  block: boolean;
  toasts: Toast[];
  log: LogLine[];
  logOpen: boolean;
  /** achievements already seen in the overview panel */
  achSeen: number;
  nid: number;
}

/**
 * 0.0.3b: UI state lives in one mutable shell object; React re-renders through a Zustand store with two counters —
 * `ui` (player actions, dialogs) and `tick` (new simulation snapshot). Components choose what they listen to:
 * `useShell()` — both; `useShell('month')` — UI actions and month changes only (heavy tabs: design, finance, market);
 * `useShell('ui')` — UI actions only (menus, dialogs).
 */
interface Revs { ui: number; tick: number; month: number }
export const useRevs = create<Revs>(() => ({ ui: 0, tick: 0, month: -1 }));
let shell: Shell | null = null;
function theShell(): Shell {
  if (!shell) shell = fresh();
  return shell;
}
const bump = () => {
  const g = theShell();
  const m = engineMirror();
  if (m && g.screen === 'game') g.S = m;
  useRevs.setState((r) => ({ ui: r.ui + 1 }));
};
const tickBump = () => {
  const S = theShell().S;
  useRevs.setState((r) => ({ tick: r.tick + 1, month: S ? Math.floor(S.day / 30) : -1 }));
};

export function useShell(granularity: 'tick' | 'month' | 'ui' = 'tick') {
  useRevs((r) => r.ui);
  useRevs((r) => (granularity === 'tick' ? r.tick : granularity === 'month' ? r.month : 0));
  return { sh: theShell(), bump };
}

function fresh(): Shell {
  const settings = loadSettings();
  configureDisplay(settings);
  setLang(settings.lang);
  return {
    screen: 'menu',
    settings,
    S: null,
    paused: false,
    speedIdx: 1,
    tab: 'overview',
    chartRange: 'all',
    newsFilter: 'all',
    prodFilter: 'all',
    marketSeg: 'all',
    draft: null,
    draftAutoName: true,
    seriesModal: null,
    prodView: 'list',
    prodSeriesFilter: 'all',
    prodSearch: '',
    logo: { shape: 'hexagon', h: 205, s: 75, l: 55 },
    difficulty: 'normal',
    trait: 'classic',
    modal: null,
    cashAlert: null,
    tenderReq: null,
    confirmText: '',
    confirmYes: null,
    block: false,
    toasts: [],
    log: [],
    logOpen: false,
    achSeen: 0,
    nid: 1,
  };
}

export function resetShell() {
  shell = fresh();
  attachTestHook();
  bump();
}

function attachTestHook() {
  attachTestBridge(theShell, applyEvents, persistSettings, bump, tickBump);
}

export function GameProvider({ children }: { children: ReactNode }) {
  attachTestHook();
  useEffect(() => {
    engineListen((S, ev) => {
      const g = theShell();
      if (S && g.screen === 'game') g.S = S;
      if (ev.length) applyEvents(g, ev, bump);
      tickBump();
    });
    let last = performance.now();
    let acc = 0;
    let painted = 0;
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const g = theShell();
      const S = g.S;
      const stopped = !S || g.paused || (!!S.gameOver && !S.endless) || g.block || g.screen !== 'game';
      // worker mode: the worker keeps time, we only tell it whether to run
      if (!engineRun(stopped, SPEEDS[g.speedIdx]) && S && !stopped) {
        acc += dt * SPEEDS[g.speedIdx];
        const n = Math.floor(acc);
        if (n > 0) {
          acc -= n;
          const ev = step(S, n);
          if (ev.length) applyEvents(g, ev, bump);
        }
        if (now - painted > (SPEEDS[g.speedIdx] >= 40 ? 700 : 450)) {
          painted = now;
          tickBump();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <>{children}</>;
}

export function applyEvents(g: Shell, ev: SimEvent[], bump: () => void) {
  const S = g.S;
  if (!S) return;
  ev.forEach((e) => {
    if (e.type === 'news') { const n = { day: e.day ?? S.day, k: e.k, p: e.p, t: e.t }; pushLog(g, { day: n.day, text: newsText(S, n), t: e.t, n }); }
    if (e.type === 'toast') pushToast(g, toastText(e), e.t || '');
    if (e.type === 'regulator') {
      g.paused = true;
      pushToast(g, t('toast_reg'), 'warn');
    }
    if (e.type === 'newYear' && g.settings.autosave && !S.gameOver) {
      const a = autosave(S);
      if (a) pushToast(g, t('autosaved', { n: slotLabel(a) }), 'muted');
    }
    if (e.type === 'cashAlert' && !S.gameOver) {
      // T-28 (audit 058 #4): at 150x sixty days pass in under half a second, so stop the clock and ask.
      g.paused = true;
      g.cashAlert = { level: e.level, days: e.days };
      if (e.level === 'negative' && g.settings.autosave) autosave(S);
    }
    if (e.type === 'gameOver') {
      g.cashAlert = null;
      g.paused = true;
      g.modal = 'over';
      g.block = true;
    }
  });
  bump();
}

export function pushToast(g: Shell, text: string, cls: string) {
  const id = g.nid++;
  g.toasts = [...g.toasts, { id, text, cls }].slice(-3);
  setTimeout(() => dismissToast(g, id), 3500);
}

export function dismissToast(g: Shell, id: number) {
  if (g !== shell || !g.toasts.some((x) => x.id === id)) return;
  g.toasts = g.toasts.filter((x) => x.id !== id);
  bump();
}

/** g.log is newest-first. */
function pushLog(g: Shell, line: LogLine) {
  g.log = [line, ...g.log].slice(0, 40);
}

/** Text of a ticker line in the current language. */
export const logText = (g: Shell, l: LogLine): string => (l.n && g.S ? newsText(g.S, l.n) : l.text);

/** T-28: «Слот 2» for manual slots, «Автосейв 1» for the rotating autosave slots. */
export const slotLabel = (n: number): string => (isAutoSlot(n) ? t('autoSlot', { n: n - AUTO_SLOTS[0] + 1 }) : t('slot', { n }));

export function latestSlot(): number {
  let best = 0,
    bt = 0;
  for (const i of [...Array.from({ length: SAVE_SLOTS }, (_, k) => k + 1), ...AUTO_SLOTS]) {
    const s = slotInfo(i);
    if (s && !s.corrupt && !s.old && (s.saved || 0) > bt) {
      bt = s.saved || 0;
      best = i;
    }
  }
  return best;
}

export function bootGame(g: Shell, S: GameState, bump: () => void) {
  g.S = S;
  g.toasts = [];
  g.draft = null;
  g.templates = [];
  g.seriesModal = null;
  g.openProduct = undefined;
  g.tenderReq = null;
  g.readNews=new Set();
  g.prodSearch='';
  g.prodSeriesFilter='all';
  g.prodFilter='all';
  g.tab = 'overview';
  // T-28 (audit 058 #16): a new or loaded game starts paused at 1× — the player looks around first
  g.paused = true;
  g.speedIdx = 0;
  g.screen = 'game';
  g.modal = null;
  g.cashAlert = null;
  g.block = false;
  g.log = S.news // newest-first, like pushLog
    .slice(0, 6)
    .map((n) => ({ day: n.day, text: newsText(S, n), t: n.t, n }));
  g.achSeen = Object.keys(S.fun?.ach || {}).length;
  if (S.reg?.active) g.paused = true;
  if (S._legacy) pushToast(g, t('legacySave', { v: S._legacy }), 'warn');
  if (!S.gameOver) pushToast(g, t('startPaused'), 'info');
  if (S.gameOver && !S.endless) {
    g.paused = true;
    g.modal = 'over';
    g.block = true;
  }
  engineLoad(S);
  bump();
}

export function safeLoad(slot: number, g: Shell): GameState | null {
  try {
    return loadSlot(slot);
  } catch (err) {
    const e = err as { code?: string; version?: string };
    pushToast(g, e.code === 'oldSave' ? t('oldSave', { v: e.version }) : t('importFail'), 'bad');
    return null;
  }
}

export function fail(g: Shell, r: { ok: boolean; reason?: string } | void, bump: () => void) {
  if (r && !r.ok && r.reason) pushToast(g, t(r.reason === 'cash' ? 'notEnoughCash' : r.reason === 'limit' ? 'overLimit' : 'e_' + r.reason), 'bad');
  bump();
}

export function persistSettings(g: Shell) {
  configureDisplay(g.settings);
  setLang(g.settings.lang);
  saveSettings(g.settings);
  document.documentElement.lang = g.settings.lang;
}

export function ask(g: Shell, text: string, yes: () => void, bump: () => void) {
  g.confirmText = text;
  g.confirmYes = () => {
    g.modal = null;
    g.block = false;
    yes();
    bump();
  };
  g.modal = 'confirm';
  g.block = true;
  bump();
}
