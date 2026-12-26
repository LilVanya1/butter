// 0.0.3b: where the simulation runs. Preferred: a Web Worker (inlined into the single-file build, works from
// file://) so fast-forward never blocks the UI. Fallback: the old in-thread loop (no Worker, or it failed).
import { dispatch as simDispatch } from '../../sim';
import SimWorker from '../../sim/worker?worker&inline';
import type { CmdResult } from '../../sim/commands';
import type { Command } from '../../types/commands';
import type { SimEvent } from '../../types/events';
import type { GameState } from '../../types/state';

type Snap = { type: 'snap'; S: GameState; events: SimEvent[]; seq: number; beforeDelete?: GameState };

let worker: Worker | null = null;
let failed = false;
let current: GameState | null = null;
let undo: {before:GameState; until:number}|null=null;

export function undoDeadline(S:GameState){
  if(undo && (undo.before.day!==S.day || performance.now()>=undo.until)) undo=null;
  return undo?.until;
}

export function undoLast(S:GameState){
  if(!undoDeadline(S)||!undo) return null;
  const before=undo.before;
  engineLoad(before);
  return before;
}
let sentSeq = 0;
let runKey = '';
let onSnap: ((S: GameState | null, events: SimEvent[]) => void) | null = null;
const waiters = new Map<number, () => void>();

export function engineMode(): 'worker' | 'local' {
  return worker && !failed ? 'worker' : 'local';
}

/** Newest on-screen mirror; bump() must point the shell at this after a command. */
export function engineMirror(): GameState | null {
  return current;
}

function flushWaiters(seq: number) {
  for (const [k, done] of waiters) {
    if (seq >= k) { waiters.delete(k); done(); }
  }
}

function ensure(): Worker | null {
  if (failed) return null;
  if (worker) return worker;
  try {
    if (typeof Worker === 'undefined') throw new Error('no worker');
    worker = new SimWorker();
    worker.onmessage = (e: MessageEvent<Snap>) => {
      const m = e.data;
      if (m.type !== 'snap') return;
      // a snapshot taken before our latest command would undo it on screen — keep the mirror, take only the events
      if (m.seq >= sentSeq) {
        current = m.S;
        if (m.beforeDelete) undo = { before: m.beforeDelete, until: performance.now() + 10000 };
      }
      onSnap?.(m.seq >= sentSeq ? m.S : null, m.events);
      flushWaiters(m.seq);
    };
    worker.onerror = () => {
      failed = true;
      worker?.terminate();
      worker = null;
      flushWaiters(Infinity);
    };
  } catch {
    failed = true;
    worker = null;
  }
  return worker;
}

export function engineListen(cb: (S: GameState | null, events: SimEvent[]) => void) {
  onSnap = cb;
}

/** Hand a game to the engine (new game, load, menu → game). */
export function engineLoad(S: GameState | null) {
  undo=null;
  current = S;
  runKey = '';
  const w = ensure();
  if (w && S) w.postMessage({ type: 'load', S, seq: ++sentSeq });
}

/** Tell the worker whether the clock runs; posts only on change. Returns false in local mode. */
export function engineRun(paused: boolean, speed: number): boolean {
  if (engineMode() !== 'worker') return false;
  const k = paused + ':' + speed;
  if (k !== runKey) { runKey = k; worker!.postMessage({ type: 'run', paused, speed }); }
  return true;
}

/** Advance N days in the worker and wait for the matching snapshot. Returns false in local mode. */
export function engineStep(days: number): Promise<boolean> {
  if (engineMode() !== 'worker' || !current) return Promise.resolve(false);
  const seq = ++sentSeq;
  return new Promise<boolean>((res) => {
    waiters.set(seq, () => res(engineMode() === 'worker'));
    worker!.postMessage({ type: 'step', days, seq });
  });
}

/** Player command: applied to the on-screen mirror at once (instant feedback) and to the authoritative worker state. */
export function dispatch(S: GameState, c: Command): CmdResult {
  const target=engineMode()==='worker' && current ? current : S;
  undo=null;
  // The worker can be days ahead of the mirror. Wait for its pre-delete snapshot.
  const workerDelete = c.t === 'delete' && engineMode() === 'worker' && current;
  if(!workerDelete && ['disc','delete','cancel','incident','series.archive','rcancel'].includes(c.t)){
    undo={before:structuredClone(target),until:performance.now()+10000};
  }
  if (engineMode() !== 'worker' || !current) {
    const result=simDispatch(S,c);
    if(!result.ok) undo=null;
    return result;
  }
  const copy = JSON.parse(JSON.stringify(c)) as Command;
  // always act on the newest mirror (a handler may hold an older snapshot from its render)
  const r = simDispatch(current, c);
  if(!r.ok) undo=null;
  if (workerDelete && r.ok) engineRun(true, 0);
  worker!.postMessage({ type: 'cmd', cmd: copy, seq: ++sentSeq });
  return r;
}

/** Reset module-level worker handles (for unit tests). */
export function resetEngine() {
  undo=null;
  worker?.terminate();
  worker = null;
  failed = false;
  current = null;
  sentSeq = 0;
  runKey = '';
  onSnap = null;
  flushWaiters(Infinity);
}
(globalThis as unknown as { __ctEngine?: () => string }).__ctEngine = engineMode;
