import { step } from '../../sim';
import type { Command } from '../../types/commands';
import type { Lang } from '../../types/ids';
import { dispatch as engineDispatch, engineMode, engineStep } from './engine';

declare const __CT_TEST_BRIDGE__: boolean | undefined;

export function attachTestBridge(
  theShell: () => { S: import('../../types/state').GameState | null; screen: string; tab: string; paused: boolean; speedIdx: number; modal: string | null; settings: { lang: Lang } },
  applyEvents: (s: never, ev: import('../../types/events').SimEvent[], bump: () => void) => void,
  persistSettings: (s: never) => void,
  bump: () => void,
  tickBump: () => void,
): void {
  if (typeof __CT_TEST_BRIDGE__ !== 'undefined' && !__CT_TEST_BRIDGE__) return;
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
        if (ev.length) applyEvents(s as never, ev, bump);
        tickBump();
      },
      setLang: (lang: Lang) => {
        const s = theShell();
        s.settings.lang = lang;
        persistSettings(s as never);
        bump();
      },
    };
  } catch { /* no-op */ }
}
