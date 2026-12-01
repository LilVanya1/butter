import { ARCH } from '../../data/arch';
import { RESEARCH_SLOTS } from '../../data/economy';
import { FEATS } from '../../data/features';
import { MEMGENS } from '../../data/memgen';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { PROCS } from '../../data/process';
import { TRANSISTORS } from '../../data/transistors';
import type { DesignSpec } from '../../types/design';
import type { TechCat } from '../../types/ids';
import type { GameState } from '../../types/state';
import { gameYear } from '../calendar';
import { fmtMoney } from '../format';
import { spend } from '../economy/spend';
import { news } from '../tick/news';

export interface TechItem {
  id: string;
  year: number;
  cost?: number;
  cost0?: number;
  days: number;
  req?: string;
  reqAny?: string[];
  alt?: boolean;
  minNode?: number;
  reqProc?: string;
}

export const TECH_CATS: TechCat[] = ['node', 'trans', 'pkg', 'arch', 'mem', 'feat', 'proc'];
export const TECH_LISTS: Record<TechCat, TechItem[]> = {
  node: NODES, trans: TRANSISTORS, pkg: PACKAGES, arch: ARCH, mem: MEMGENS, feat: FEATS, proc: PROCS,
};

export function archList(S: GameState): string[] {
  return ARCH.filter((a) => S.researched.arch[a.id]).map((a) => a.id);
}

/** Researched ids of a category, in data order. */
export function researchedList(S: GameState, cat: TechCat): string[] {
  const done = S.researched[cat] || {};
  return TECH_LISTS[cat].filter((t) => done[t.id]).map((t) => t.id);
}

/** Newest memory interface the company can design for. */
export function bestMem(S: GameState): string {
  const l = researchedList(S, 'mem');
  return l.length ? l[l.length - 1] : MEMGENS[0].id;
}

/**
 * 0.0.2b: copies the company's research into a design spec (like `arch` before): memory interface,
 * on-die features and production technologies. Toggles the company cannot use are switched off.
 */
export function stampSpec(S: GameState, spec: DesignSpec): DesignSpec {
  spec.arch = archList(S);
  // A derivative keeps its parent's core: architecture features, ISA and pipeline.
  const parent = spec.base !== undefined ? S.products.find((p) => p.id === spec.base) : undefined;
  if (spec.base !== undefined && !parent) delete spec.base;
  if (parent) {
    const pa = parent.spec.arch || [];
    spec.arch = spec.arch.filter((a) => pa.indexOf(a) >= 0);
    spec.isa = parent.spec.isa;
    spec.pipe = parent.spec.pipe;
  }
  if (!S.researched.arch.smt) spec.smt = false;
  spec.mem = bestMem(S);
  spec.feat = researchedList(S, 'feat');
  spec.proc = researchedList(S, 'proc');
  return spec;
}

/** Prerequisites of a tech: explicit `req`/`reqAny`, otherwise the previous non-side-branch item of a chain. */
export function techPrereq(cat: TechCat, idx: number): string[] {
  const list = TECH_LISTS[cat];
  const it = list[idx];
  if (it.reqAny) return it.reqAny;
  if (it.req) return [it.req];
  if (cat === 'arch' || cat === 'feat' || cat === 'proc') return [];
  for (let i = idx - 1; i >= 0; i--) if (!list[i].alt) return [list[i].id];
  return [];
}

export function researchInfo(S: GameState, cat: TechCat, id: string) {
  const list = TECH_LISTS[cat];
  let idx = 0;
  for (let i = 0; i < list.length; i++) if (list[i].id === id) idx = i;
  const item = list[idx];
  const cost = cat === 'pkg' ? (item.cost0 || 0) : (item.cost || 0);
  const days = item.days;
  const done = !!(S.researched[cat] || {})[id];
  const active = S.researching.some((r) => r.cat === cat && r.id === id);
  const pre = techPrereq(cat, idx);
  let reason: string | null = null;
  if (!done && !active) {
    if (gameYear(S) < item.year) reason = 'year';
    else if (pre.length && !pre.some((p) => (S.researched[cat] || {})[p])) reason = 'prereq';
    else if ((cat === 'trans' || cat === 'proc') && item.minNode && !S.researched.node[NODES[item.minNode].id]) reason = 'node';
    else if (cat === 'node' && item.reqProc && !S.researched.proc?.[item.reqProc]) reason = 'proc';
    else if (S.researching.length >= RESEARCH_SLOTS) reason = 'slots';
    else if (S.company.cash < cost) reason = 'cash';
  }
  return { item, cost, days, done, active, reason, pre, can: !done && !active && !reason };
}

export function startResearch(S: GameState, cat: TechCat, id: string): { ok: boolean; reason?: string } {
  const inf = researchInfo(S, cat, id);
  if (!inf.can) return { ok: false, reason: inf.reason || 'done' };
  spend(S, 'research', inf.cost);
  S.stats.researchSpent += inf.cost;
  S.researching.push({ cat, id, progress: 0, days: inf.days });
  news(S, 'research_start', { cat, id, cost: fmtMoney(inf.cost) });
  return { ok: true };
}

export function setRdBudget(S: GameState, v: number): void {
  S.company.rdBudget = Math.max(0, Math.round(+v || 0));
}
