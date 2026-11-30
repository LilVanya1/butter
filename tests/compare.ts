// Parity check: same seed and actions in the original JS engine and the TS port.
import fs from 'fs';
import vm from 'vm';
import { defaultSpec, newGame, serialize, startDesign, step } from '../src/sim/index.ts';
import type { GameState } from '../src/types/state.ts';

const sandbox: Record<string, unknown> = { console, Math, Date, JSON, Object, Array, Number, String, Boolean, isFinite, isNaN, parseInt, parseFloat };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of ['util', 'data', 'history', 'design', 'engine', 'rivals', 'save', 'i18n']) {
  vm.runInContext(fs.readFileSync('game/js/' + f + '.js', 'utf8'), sandbox, { filename: f + '.js' });
}
const old = sandbox.CT as {
  newGame: (o: object) => GameState;
  step: (s: GameState, n: number) => void;
  startDesign: (s: GameState, spec: object) => { ok: boolean };
  defaultSpec: (s: GameState) => object;
  year: (s: GameState) => number;
  fmtMoney: (n: number) => string;
};

function play(kind: 'old' | 'new', days: number, hist: boolean) {
  const opt = { difficulty: 'normal' as const, seed: 12345, name: 'TestCo', founder: 'A', histRivals: hist };
  const S = kind === 'old' ? old.newGame(opt) : newGame(opt);
  const spec = kind === 'old' ? old.defaultSpec(S) : defaultSpec(S);
  if (kind === 'old') old.startDesign(S, Object.assign(spec, { name: 'NOVA-1' }));
  else startDesign(S, { ...spec, name: 'NOVA-1' });
  if (kind === 'old') old.step(S, days);
  else step(S, days);
  return S;
}

function sig(S: GameState) {
  return {
    day: S.day,
    cash: Math.round(S.company.cash),
    debt: Math.round(S.company.debt),
    brand: +S.company.brand.toFixed(4),
    lines: S.fab.lines,
    products: S.products.length,
    projects: S.projects.length,
    sold: Math.round(S.stats.cpusSold),
    rivals: S.rivals.filter((r) => !r.dead && r.entered !== false).length,
    news: S.news.length,
    rng: S.rng,
    months: S.months.length,
  };
}

const days = +(process.argv[2] || 400);
let failed = 0;
for (const hist of [true, false]) {
  const a = sig(play('old', days, hist));
  const b = sig(play('new', days, hist));
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(hist ? 'historical' : 'procedural', ok ? 'OK' : 'DIFF', days, 'days');
  if (!ok) {
    failed++;
    console.log(' old', a);
    console.log(' new', b);
  }
}
const S = newGame({ seed: 12345, name: 'TestCo' });
const back = JSON.parse(serialize(S)).state;
const again = serialize({ ...S, _events: [], ...back });
console.log('serialize', again.length > 100 ? 'OK' : 'SHORT');
if (failed) process.exit(1);
