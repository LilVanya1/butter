// 0.0.3b: the research catalogue — all tech lists, prerequisites (inside and across branches), lookups.
import { ARCH } from '../../data/arch';
import { FEATS } from '../../data/features';
import { MEMGENS } from '../../data/memgen';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { PROCS } from '../../data/process';
import { TRANSISTORS } from '../../data/transistors';
import type { TechCat } from '../../types/ids';
import type { GameState } from '../../types/state';

export interface TechItem {
  id: string;
  /** historical year H: research «on time» (≈ design start of the first real chip, or the node's volume year) */
  year: number;
  /** first real chip that shipped with it */
  ship?: number;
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

export const techKey = (cat: TechCat, id: string) => cat + ':' + id;

export function findTech(cat: TechCat, id: string): { item: TechItem; idx: number } {
  const list = TECH_LISTS[cat];
  for (let i = 0; i < list.length; i++) if (list[i].id === id) return { item: list[i], idx: i };
  return { item: list[0], idx: 0 };
}

/** Prerequisites of a tech inside its branch: explicit `req`/`reqAny` (any one), otherwise the previous non-side-branch item. */
export function techPrereq(cat: TechCat, idx: number): string[] {
  const list = TECH_LISTS[cat];
  const it = list[idx];
  if (it.reqAny) return it.reqAny;
  if (it.req) return [it.req];
  if (cat === 'arch' || cat === 'feat' || cat === 'proc') return [];
  for (let i = idx - 1; i >= 0; i--) if (!list[i].alt) return [list[i].id];
  return [];
}

/** Cross-branch requirements (all needed): a node needs its process step, a transistor / process step needs a node. */
export function techCross(cat: TechCat, item: TechItem): { cat: TechCat; id: string }[] {
  const out: { cat: TechCat; id: string }[] = [];
  if (cat === 'node' && item.reqProc) out.push({ cat: 'proc', id: item.reqProc });
  if ((cat === 'trans' || cat === 'proc') && item.minNode) out.push({ cat: 'node', id: NODES[item.minNode].id });
  return out;
}

export function isDone(S: GameState, cat: TechCat, id: string): boolean {
  return !!(S.researched[cat] || {})[id];
}

/** Base (on-time) cost and duration from the data tables. */
export function baseCost(cat: TechCat, item: TechItem): number {
  return cat === 'pkg' ? (item.cost0 || 0) : (item.cost || 0);
}
