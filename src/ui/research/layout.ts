// 0.0.3b tech-tree layout: x = historical year (era columns), one lane per branch, items stacked in sub-rows
// so nothing overlaps; edges = prerequisites inside a branch (all / any-of) and across branches.
import { END_YEAR, START_YEAR } from '../../data/meta';
import { TECH_CATS, TECH_LISTS, techCross, techKey, techPrereq } from '../../sim';
import type { TechCat } from '../../types/ids';

export const NODE_W = 136;
export const NODE_H = 42;
export const ROW_GAP = 10;
export const LANE_HEAD = 24;
export const LANE_PAD = 10;
export const LEFT = 24;
export const TOP = 46;

export interface LNode { key: string; cat: TechCat; id: string; H: number; x: number; y: number; row: number }
export interface LEdge { from: string; to: string; kind: 'req' | 'any' | 'cross' }
export interface LLane { cat: TechCat; y: number; h: number; collapsed: boolean; count: number }
export interface Layout {
  nodes: Map<string, LNode>; edges: LEdge[]; lanes: LLane[]; width: number; height: number;
  ppy: number; xOf: (yf: number) => number; deps: Map<string, string[]>; reqs: Map<string, string[]>;
}

export const ERAS: { from: number; to: number; ru: string; en: string }[] = [
  { from: 1971, to: 1978, ru: 'Рассвет: 4 и 8 бит', en: 'Dawn: 4 & 8 bit' },
  { from: 1978, to: 1989, ru: '16/32 бита и ПК', en: '16/32 bit & the PC' },
  { from: 1989, to: 2004, ru: 'Гонка частот', en: 'The clock race' },
  { from: 2004, to: 2012, ru: 'Многоядерность', en: 'Multi-core' },
  { from: 2012, to: 2020, ru: 'Мобильность и SoC', en: 'Mobile & SoC' },
  { from: 2020, to: 2031, ru: 'Чиплеты и ИИ', en: 'Chiplets & AI' },
];

export function computeLayout(ppy: number, collapsed: Set<TechCat>): Layout {
  const xOf = (yf: number) => LEFT + (yf - START_YEAR) * ppy;
  const nodes = new Map<string, LNode>();
  const lanes: LLane[] = [];
  let y = TOP;
  for (const cat of TECH_CATS) {
    const list = TECH_LISTS[cat];
    const order = list.map((it, i) => ({ it, i })).sort((a, b) => a.it.year - b.it.year || a.i - b.i);
    const rowEnd: number[] = [];
    let rows = 0;
    for (const { it } of order) {
      const x = xOf(it.year);
      let r = rowEnd.findIndex((e) => e <= x);
      if (r < 0) { r = rowEnd.length; rowEnd.push(0); }
      rowEnd[r] = x + NODE_W + 12;
      rows = Math.max(rows, r + 1);
      const c = collapsed.has(cat);
      nodes.set(techKey(cat, it.id), { key: techKey(cat, it.id), cat, id: it.id, H: it.year, x, y: c ? y + LANE_HEAD / 2 : y + LANE_HEAD + r * (NODE_H + ROW_GAP), row: r });
    }
    const c = collapsed.has(cat);
    const h = c ? LANE_HEAD + 6 : LANE_HEAD + rows * (NODE_H + ROW_GAP) + LANE_PAD;
    lanes.push({ cat, y, h, collapsed: c, count: list.length });
    y += h;
  }
  const edges: LEdge[] = [];
  const deps = new Map<string, string[]>();
  const reqs = new Map<string, string[]>();
  const add = (from: string, to: string, kind: LEdge['kind']) => {
    edges.push({ from, to, kind });
    deps.set(from, [...(deps.get(from) || []), to]);
    reqs.set(to, [...(reqs.get(to) || []), from]);
  };
  for (const cat of TECH_CATS) {
    TECH_LISTS[cat].forEach((it, idx) => {
      const pre = techPrereq(cat, idx);
      const any = !!it.reqAny && it.reqAny.length > 1;
      pre.forEach((p) => add(techKey(cat, p), techKey(cat, it.id), any ? 'any' : 'req'));
      techCross(cat, it).forEach((c) => add(techKey(c.cat, c.id), techKey(cat, it.id), 'cross'));
    });
  }
  return { nodes, edges, lanes, width: xOf(END_YEAR + 1) + NODE_W, height: y + 16, ppy, xOf, deps, reqs };
}

/** All ancestors (prerequisite chain) of a node. */
export function ancestors(L: Layout, key: string): Set<string> {
  const out = new Set<string>();
  const st = [key];
  while (st.length) { const k = st.pop()!; for (const r of L.reqs.get(k) || []) if (!out.has(r)) { out.add(r); st.push(r); } }
  return out;
}
