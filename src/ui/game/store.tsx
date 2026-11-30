import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { setLang } from '../../i18n/lang';
import { newsText, toastText } from '../../i18n/news';
import { t } from '../../i18n/t';
import { loadSettings, loadSlot, saveSettings, saveSlot, slotInfo, step, type Settings } from '../../sim';
import type { DifficultyId } from '../../types/ids';
import type { DesignSpec } from '../../types/design';
import type { GameState, Logo } from '../../types/state';
import type { SimEvent } from '../../types/events';

export const SPEEDS = [1, 3, 10, 40, 150];
export const TABS = ['overview', 'research', 'design', 'progress', 'products', 'market', 'marketing', 'factory', 'finance', 'news'] as const;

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
  nid: number;
  ping: () => void;
}

const GameCtx = createContext<{ sh: Shell; bump: () => void } | null>(null);

export function useShell() {
  const ctx = useContext(GameCtx);
  if (!ctx) throw new Error('game');
  return ctx;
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
    nid: 1,
    ping: () => {},
  };
}

export function GameProvider({ children }: { children: ReactNode }) {
  const sh = useRef<Shell>(null as unknown as Shell);
  if (!sh.current) sh.current = fresh();
  const [rev, setRev] = useState(0);
  const bump = () => setRev((n) => n + 1);
  sh.current.ping = bump;
  const api = useRef({ sh, bump });
  api.current = { sh, bump };

  useEffect(() => {
    let last = performance.now();
    let acc = 0;
    let painted = 0;
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const g = api.current.sh.current;
      const S = g.S;
      if (S && !g.paused && !(S.gameOver && !S.endless) && !g.block) {
        acc += dt * SPEEDS[g.speedIdx];
        const n = Math.floor(acc);
        if (n > 0) {
          acc -= n;
          const ev = step(S, n);
          if (ev.length) applyEvents(g, ev, api.current.bump);
        }
        if (now - painted > (SPEEDS[g.speedIdx] >= 40 ? 700 : 450)) {
          painted = now;
          api.current.bump();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <GameCtx.Provider value={{ sh: sh.current, bump }}>
      {children}
      <span className="hidden">{rev}</span>
    </GameCtx.Provider>
  );
}

export function applyEvents(g: Shell, ev: SimEvent[], bump: () => void) {
  const S = g.S;
  if (!S) return;
  ev.forEach((e) => {
    if (e.type === 'news') pushLog(g, { day: S.day, text: newsText(S, { day: S.day, k: e.k, p: e.p, t: e.t }), t: e.t });
    if (e.type === 'toast') pushToast(g, toastText(e), e.t || '');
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
  if (S._legacy) pushToast(g, t('legacySave', { v: S._legacy }), 'warn');
  if (S.gameOver && !S.endless) {
    g.paused = true;
    g.modal = 'over';
    g.block = true;
  }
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
