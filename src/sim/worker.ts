// 0.0.3b: the simulation thread. The worker owns the authoritative GameState and advances time on its own clock;
// the UI keeps a read-only mirror (snapshots ~3–5 per second) and forwards player commands. The engine is
// deterministic, so a command applied to the mirror and to the worker gives the same result.
import { dispatch, step } from './index';
import type { Command } from '../types/commands';
import type { SimEvent } from '../types/events';
import type { GameState } from '../types/state';

type In =
  | { type: 'load'; S: GameState; seq: number }
  | { type: 'run'; paused: boolean; speed: number }
  | { type: 'cmd'; cmd: Command; seq: number }
  | { type: 'step'; days: number; seq: number };

let S: GameState | null = null;
let paused = true;
let speed = 3;
let seq = 0;
let acc = 0;
let last = performance.now();
let lastPost = 0;
let pending: SimEvent[] = [];

function post(now: number, beforeDelete?: GameState) {
  if (!S) return;
  (self as unknown as Worker).postMessage({ type: 'snap', S, events: pending, seq, beforeDelete });
  pending = [];
  lastPost = now;
}

self.onmessage = (e: MessageEvent<In>) => {
  const m = e.data;
  const now = performance.now();
  if (m.type === 'load') { S = m.S; S._events = []; seq = m.seq; acc = 0; post(now); }
  else if (m.type === 'run') { paused = m.paused; speed = m.speed; }
  else if (m.type === 'cmd' && S) {
    const beforeDelete = m.cmd.t === 'delete' ? structuredClone(S) : undefined;
    const result = dispatch(S, m.cmd);
    if (S._events?.length) { pending.push(...S._events); S._events = []; }
    seq = m.seq;
    post(now, result.ok ? beforeDelete : undefined);
  }
  else if (m.type === 'step' && S) {
    const ev = step(S, m.days);
    if (ev.length) pending.push(...ev);
    seq = m.seq;
    post(now);
  }
};

setInterval(() => {
  const now = performance.now();
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!S || paused || (S.gameOver && !S.endless)) return;
  acc += dt * speed;
  const n = Math.floor(acc);
  if (n <= 0) return;
  acc -= n;
  // Day by day, so a pause-worthy event (cash alert, regulator, game over) stops the clock on that very day even at 150x.
  const ev: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    const d = step(S, 1);
    ev.push(...d);
    if (d.some((x) => x.type === 'gameOver' || x.type === 'regulator' || x.type === 'cashAlert')) { paused = true; acc = 0; break; }
  }
  if (ev.length) pending.push(...ev);
  const urgent = ev.some((x) => x.type === 'gameOver' || x.type === 'newYear' || x.type === 'toast' || x.type === 'regulator' || x.type === 'cashAlert');
  if (urgent || now - lastPost > (speed >= 40 ? 450 : 250)) post(now);
}, 16);
