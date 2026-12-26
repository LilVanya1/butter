// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from '../../src/types/state';
import { defaultSpec, dispatch, newGame, serialize, step } from '../../src/sim';

class MockWorker {
  static instances: MockWorker[] = [];
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  posted: unknown[] = [];
  terminated = false;

  constructor() {
    MockWorker.instances.push(this);
  }
  postMessage(msg: unknown) {
    this.posted.push(msg);
  }
  terminate() {
    this.terminated = true;
  }
  emitSnap(S: GameState, events: unknown[], seq: number, beforeDelete?: GameState) {
    this.onmessage?.({ data: { type: 'snap', S, events, seq, beforeDelete } } as MessageEvent);
  }
}

vi.mock('../../src/sim/worker?worker&inline', () => ({
  default: MockWorker,
}));

const engine = await import('../../src/ui/game/engine');
const store = await import('../../src/ui/game/store');

function ShellProbe({ onReady }: { onReady: (sh: ReturnType<typeof store.useShell>['sh'], bump: () => void) => void }) {
  const u = store.useShell('ui');
  onReady(u.sh, u.bump);
  return null;
}

function TickCounter({ counts }: { counts: { tick: number } }) {
  store.useShell('tick');
  counts.tick++;
  return null;
}

function MonthCounter({ counts }: { counts: { month: number; tick: number } }) {
  store.useShell('month');
  counts.month++;
  return <TickCounter counts={counts} />;
}

function Counters({ counts, onReady }: { counts: { ui: number; month: number; tick: number }; onReady: (sh: ReturnType<typeof store.useShell>['sh'], bump: () => void) => void }) {
  const u = store.useShell('ui');
  onReady(u.sh, u.bump);
  counts.ui++;
  return <MonthCounter counts={counts} />;
}

describe('worker-engine bridge and Zustand store', () => {
  beforeEach(() => {
    MockWorker.instances = [];
    (globalThis as unknown as { Worker?: unknown }).Worker = MockWorker;
    engine.resetEngine();
    store.resetShell();
  });

  it('handles load, command seq race guard, step promise, and error fallback', async () => {
    const S = newGame({ difficulty: 'normal', seed: 101, histRivals: false, name: 'WCo', founder: 'F' });
    const received: { S: GameState | null; evLen: number }[] = [];
    engine.engineListen((snapS, ev) => received.push({ S: snapS, evLen: ev.length }));

    engine.engineLoad(S);
    expect(engine.engineMode()).toBe('worker');
    expect(MockWorker.instances.length).toBe(1);
    const w = MockWorker.instances[0];
    expect((w.posted[0] as { type: string; seq: number }).type).toBe('load');

    // Dispatch command: sentSeq increments to 2
    const res = engine.dispatch(S, { t: 'rdBudget', v: 50000 });
    expect(res.ok).toBe(true);
    expect(S.company.rdBudget).toBe(50000);
    expect((w.posted[1] as { type: string; seq: number }).seq).toBe(2);

    // Stale snapshot (seq 1 < sentSeq 2) must NOT overwrite the mirror (passes null)
    const stale = newGame({ difficulty: 'normal', seed: 101, histRivals: false, name: 'Stale', founder: 'F' });
    w.emitSnap(stale, [{ type: 'toast', k: 'toast_launch' }], 1);
    expect(received[0].S).toBeNull();
    expect(received[0].evLen).toBe(1);

    // Current snapshot (seq 2 >= sentSeq 2) updates mirror
    w.emitSnap(S, [], 2);
    expect(received[1].S).toBe(S);

    // engineRun sends only when state changes
    expect(engine.engineRun(false, 3)).toBe(true);
    expect(engine.engineRun(false, 3)).toBe(true);
    expect(w.posted.filter((m) => (m as { type: string }).type === 'run').length).toBe(1);

    // engineStep resolves only when matching seq snapshot returns
    let resolved = false;
    const p = engine.engineStep(30).then((ok) => { resolved = true; return ok; });
    expect(resolved).toBe(false);
    w.emitSnap(S, [], 3);
    expect(await p).toBe(true);
    expect(resolved).toBe(true);

    // worker.onerror falls back cleanly to local mode
    w.onerror?.(new Event('error'));
    expect(w.terminated).toBe(true);
    expect(engine.engineMode()).toBe('local');
    expect(await engine.engineStep(1)).toBe(false);
  });

  it('undo restores the worker day even when the displayed model was a day behind', () => {
    const S = newGame({ difficulty: 'easy', seed: 11, histRivals: false, name: 'Lab', founder: 'Dev' });
    expect(dispatch(S, { t: 'design', spec: { ...defaultSpec(S), name: 'North' } }).ok).toBe(true);
    step(S, 400);
    const pid = S.products[0].id;
    expect(dispatch(S, { t: 'disc', pid }).ok).toBe(true);
    engine.engineLoad(S);
    const w = MockWorker.instances[0];
    const before = structuredClone(S);
    step(before, 1);
    const after = structuredClone(before);
    expect(dispatch(after, { t: 'delete', pid }).ok).toBe(true);
    expect(engine.dispatch(S, { t: 'delete', pid }).ok).toBe(true);
    expect(engine.undoLast(S)).toBeNull();
    w.emitSnap(after, [], 2, before);
    const restored = engine.undoLast(after);
    expect(restored?.day).toBe(S.day + 1);
    expect(restored?.company.cash).toBe(before.company.cash);
    expect(restored?.products[0].id).toBe(pid);
    w.emitSnap(after, [], 2, before);
    expect(engine.undoLast(after)).toBeNull();
  });

  it('applyEvents handles regulator pause, annual autosave, and gameOver', () => {
    const S = newGame({ difficulty: 'normal', seed: 102, histRivals: false, name: 'EvCo', founder: 'F' });
    let capturedShell!: ReturnType<typeof store.useShell>['sh'];
    let bumpFn!: () => void;
    render(<ShellProbe onReady={(sh, bump) => { capturedShell = sh; bumpFn = bump; }} />);

    store.bootGame(capturedShell, S, bumpFn);
    expect(capturedShell.screen).toBe('game');
    // T-28 (audit 058 #16): a new or loaded game starts paused at 1× with a hint
    expect(capturedShell.paused).toBe(true);
    expect(capturedShell.speedIdx).toBe(0);
    expect(capturedShell.toasts.some((x) => /паузе|paused/.test(x.text))).toBe(true);
    capturedShell.paused = false;

    store.applyEvents(capturedShell, [{ type: 'regulator', id: 'patent' }], bumpFn);
    expect(capturedShell.paused).toBe(true);

    capturedShell.settings.autosave = true;
    capturedShell.settings.slot = 2;
    localStorage.removeItem('chipTycoon.slot.2');
    store.applyEvents(capturedShell, [{ type: 'newYear', y: 1972 }], bumpFn);
    // T-28 audit 058 #1: autosave goes to its own rotating slot, never the manual quick-save slot.
    expect(localStorage.getItem('chipTycoon.slot.2')).toBeNull();
    expect(localStorage.getItem('chipTycoon.slot.101')).toBeTruthy();

    // T-28 audit 058 #4: a cash alert pauses the game, opens the loan offer and writes a crisis autosave.
    capturedShell.paused = false;
    localStorage.removeItem('chipTycoon.slot.102');
    store.applyEvents(capturedShell, [{ type: 'cashAlert', level: 'negative', days: 60 }], bumpFn);
    expect(capturedShell.paused).toBe(true);
    expect(capturedShell.cashAlert).toEqual({ level: 'negative', days: 60 });
    expect(localStorage.getItem('chipTycoon.slot.102')).toBeTruthy();

    store.applyEvents(capturedShell, [{ type: 'gameOver' }], bumpFn);
    expect(capturedShell.cashAlert).toBeNull();
    expect(capturedShell.modal).toBe('over');
    expect(capturedShell.block).toBe(true);
    expect(capturedShell.paused).toBe(true);

    const json = serialize(S);
    expect(json).toContain('EvCo');
  });

  it('useShell granularities (ui vs month vs tick) re-render selectively', () => {
    const counts = { ui: 0, month: 0, tick: 0 };
    let capturedSh!: ReturnType<typeof store.useShell>['sh'];
    let capturedBump!: () => void;

    render(
      <store.GameProvider>
        <Counters counts={counts} onReady={(sh, bump) => { capturedSh = sh; capturedBump = bump; }} />
      </store.GameProvider>,
    );
    const S = newGame({ difficulty: 'normal', seed: 103, histRivals: false, name: 'Gran', founder: 'F' });
    act(() => {
      store.bootGame(capturedSh, S, capturedBump);
    });

    const w = MockWorker.instances[0];
    // First snapshot sets month from -1 -> 0
    act(() => {
      S.day = 5;
      w.emitSnap(S, [], 1);
    });
    const afterFirst = { ...counts };

    // Second snapshot in same month (day 6, month 0): only tick re-renders, not month or ui
    act(() => {
      S.day = 6;
      w.emitSnap(S, [], 1);
    });
    expect(counts.tick).toBeGreaterThan(afterFirst.tick);
    expect(counts.month).toBe(afterFirst.month);
    expect(counts.ui).toBe(afterFirst.ui);

    // Snapshot crossing month boundary (day 35, month 1): tick and month re-render, ui stays unchanged
    act(() => {
      S.day = 35;
      w.emitSnap(S, [], 1);
    });
    expect(counts.month).toBeGreaterThan(afterFirst.month);
    expect(counts.ui).toBe(afterFirst.ui);
  });
});
