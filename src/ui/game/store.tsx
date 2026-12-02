import { useEffect, type ReactNode } from 'react';
import { create } from 'zustand';
import { setLang } from '../../i18n/lang';
import { newsText, toastText } from '../../i18n/news';
import { t } from '../../i18n/t';
import { loadSettings, loadSlot, saveSettings, saveSlot, slotInfo, step, type Settings } from '../../sim';
import type { Command } from '../../types/commands';
import type { DifficultyId, Lang } from '../../types/ids';
import type { DesignSpec } from '../../types/design';
import type { GameState, Logo } from '../../types/state';
import type { SimEvent } from '../../types/events';
import { dispatch as engineDispatch, engineListen, engineLoad, engineMode, engineRun, engineStep } from './engine';

export const SPEEDS = [1, 3, 10, 40, 150];
export const TABS = ['overview', 'research', 'design', 'progress', 'products', 'contracts', 'market', 'marketing', 'factory', 'finance', 'news'] as const;

export interface Toast {
  id: number;
  text: string;
  cls: string;
}
export interface LogLine {
  day: number;
  text: string;
  t: string;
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
  logo: Logo;
  difficulty: DifficultyId;
  modal: 'settings' | 'saves' | 'about' | 'confirm' | 'over' | null;
  confirmText: string;
  confirmYes: (() => void) | null;
  block: boolean;
  toasts: Toast[];
  log: LogLine[];
  logOpen: boolean;
  /** achievements already seen in the overview panel */
  achSeen: number;
  nid: number;
  ping: () => void;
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
const bump = () => useRevs.setState((r) => ({ ui: r.ui + 1 }));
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
    logo: { shape: 'hexagon', h: 205, s: 75, l: 55 },
    difficulty: 'normal',
    modal: null,
    confirmText: '',
    confirmYes: null,
    block: false,
    toasts: [],
    log: [],
    logOpen: true,
    achSeen: 0,
    nid: 1,
    ping: () => {},
  };
}

export function resetShell() {
  shell = fresh();
  attachTestHook();
  bump();
}

function attachTestHook() {
  try {
    const on = globalThis.location?.search?.includes('test=1') || globalThis.localStorage?.getItem('chipTycoon.test') === '1';
    if (!on) return;
    (globalThis as unknown as { __ctTest?: unknown }).__ctTest = {
      mode: engineMode,
      state: () => theShell().S,
      shell: () => {
        const s = theShell();
        return { screen: s.screen, tab: s.tab, paused: s.paused, speedIdx: s.speedIdx, modal: s.modal, lang: s.settings.lang };
      },
      dispatch: (cmd: Command) => {
        const s = theShell();
        if (!s.S) return { ok: false, reason: 'noGame' };
        const r = engineDispatch(s.S, cmd);
        bump();
        return r;
      },
      step: async (days = 1) => {
        const s = theShell();
        if (!s.S || (await engineStep(days))) return;
        const ev = step(s.S, days);
        if (ev.length) applyEvents(s, ev, bump);
        tickBump();
      },
      setLang: (lang: Lang) => {
        const s = theShell();
        s.settings.lang = lang;
        persistSettings(s);
        bump();
      },
    };
  } catch { /* no-op */ }
}

export function GameProvider({ children }: { children: ReactNode }) {
  const g0 = theShell();
  g0.ping = bump;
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
    const joke = (k: string) => !g.settings.jokes && (k === 'toast_slogan' || (k.indexOf('fun_') === 0 && k !== 'fun_ach' && k.indexOf('fun_inc') !== 0 && k.indexOf('fun_res') !== 0));
    if (e.type === 'news' && !joke(e.k)) pushLog(g, { day: S.day, text: newsText(S, { day: S.day, k: e.k, p: e.p, t: e.t }), t: e.t });
    if (e.type === 'toast' && !joke(e.k)) pushToast(g, toastText(e), e.t || '');
    if (e.type === 'incident' || e.type === 'regulator') {
      g.paused = true;
      pushToast(g, t(e.type === 'regulator' ? 'toast_reg' : 'toast_incident'), 'warn');
    }
    if (e.type === 'newYear' && g.settings.autosave && !S.gameOver) {
      if (saveSlot(S, g.settings.slot)) pushToast(g, t('autosaved', { n: g.settings.slot }), 'muted');
    }
    if (e.type === 'gameOver') {
      g.paused = true;
      g.modal = 'over';
      g.block = true;
    }
  });
  bump();
}

export function pushToast(g: Shell, text: string, cls: string) {
  const id = g.nid++;
  g.toasts = [...g.toasts, { id, text, cls }].slice(-4);
  setTimeout(() => {
    g.toasts = g.toasts.filter((x) => x.id !== id);
    g.ping();
  }, 2800);
}

function pushLog(g: Shell, line: LogLine) {
  g.log = [line, ...g.log].slice(0, 40);
}

export function latestSlot(): number {
  let best = 0,
    bt = 0;
  for (let i = 1; i <= 5; i++) {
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
  g.draft = null;
  g.tab = 'overview';
  g.paused = false;
  g.speedIdx = 1;
  g.screen = 'game';
  g.modal = null;
  g.block = false;
  g.log = S.news
    .slice(0, 6)
    .reverse()
    .map((n) => ({ day: n.day, text: newsText(S, n), t: n.t }));
  g.achSeen = Object.keys(S.fun?.ach || {}).length;
  if (S.fun?.inc || S.reg?.active) g.paused = true;
  if (S._legacy) pushToast(g, t('legacySave', { v: S._legacy }), 'warn');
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
