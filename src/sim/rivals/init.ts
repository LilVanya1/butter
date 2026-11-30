import { EMB_STICK, HIST_KEEP } from '../../data/economy';
import { HIST_CHIPS } from '../../data/history/chips';
import { histCompany } from '../../data/history/companies';
import type { GameState, Rival, RivalProduct } from '../../types/state';
import { diff } from '../economy/books';
import { rand } from '../math';

export interface RivalSeed {
  id: string;
  name: string;
  color: string;
  focus: Rival['focus'];
  style: string;
  cash: number;
  brand: number;
  lag?: number;
  prefix?: string;
  hist?: boolean;
  enter?: number;
  exit?: number;
  why?: string;
  by?: string;
  capShare?: number;
  next?: string;
  logo?: Rival['logo'];
  full?: string;
  backed?: boolean;
}

export function initRival(S: GameState, def: RivalSeed): Rival {
  const d = diff(S);
  const r: Rival = {
    id: def.id, name: def.name, color: def.color, focus: def.focus, style: def.style, lag: def.lag ?? 0, prefix: def.prefix ?? '',
    cash: def.cash * (0.8 + 0.2 * d.rival), brand: def.brand, products: [], capacity: 200, util: 0,
    monthRev: 0, monthUnits: 0, rev12: [], model: 0, nextLaunch: Math.floor(rand(S) * 200), lastLaunch: -999,
    adBoost: 0, adLeft: 0, dead: false, nodeIdx: 0,
  };
  if (def.hist) {
    r.hist = true; r.entered = false; r.enter = def.enter; r.exit = def.exit; r.why = def.why || ''; r.by = def.by || '';
    r.capShare = def.capShare; r.next = def.next || ''; r.chipPtr = 0; r.delay = 0; r.capacity = 0; r.style = def.style;
    r.logo = def.logo; r.full = def.full; r.lag = 0.3; r.backed = !!def.backed; r.brandBase = def.brand; r.nextLaunch = 1e9; r.genN = 0;
  }
  return r;
}

export function rivalEco(r: Rival, yf: number): number {
  if (!r.hist) return 1;
  const c = histCompany(r.id);
  if (!c || !c.eco) return 1;
  let m = 1;
  c.eco.forEach((e) => { if (yf >= e[0]) m = e[1]; });
  return m;
}

export function rivalEmb(r: Rival, q?: RivalProduct): number {
  if (!r.hist || !q || q.mainSeg !== 'emb') return 1;
  const c = histCompany(r.id);
  const hc = q.hist !== undefined ? HIST_CHIPS[q.hist] : undefined;
  if (c && c.emb) return c.emb;
  return hc && hc.yf >= 1989 ? EMB_STICK : 1;
}

export function trimLineup(r: Rival): void {
  if (!r.hist) { while (r.products.length > 3) r.products.shift(); return; }
  const isE = (q: RivalProduct) => q.mainSeg === 'emb' && r.focus !== 'emb';
  const main = r.products.filter((q) => !isE(q));
  const emb = r.products.filter(isE);
  while (main.length > HIST_KEEP) main.shift();
  while (emb.length > 3) emb.shift();
  r.products = r.products.filter((q) => main.indexOf(q) >= 0 || emb.indexOf(q) >= 0);
}

export function rivalActive(r: Rival): boolean {
  return !r.dead && r.entered !== false;
}

export function rivalVisible(r: Rival): boolean {
  return r.entered !== false;
}
