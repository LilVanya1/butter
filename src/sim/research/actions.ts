import { ARCH } from '../../data/arch';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { TRANSISTORS } from '../../data/transistors';
import type { ArchTech, PackageTech, ProcessNode, TransistorTech } from '../../data/types';
import type { TechCat } from '../../types/ids';
import type { GameState } from '../../types/state';
import { gameYear } from '../calendar';
import { fmtMoney } from '../format';
import { spend } from '../economy/spend';
import { news } from '../tick/news';

const CATS = { node: NODES, trans: TRANSISTORS, pkg: PACKAGES, arch: ARCH };

export function archList(S: GameState): string[] {
  return ARCH.filter((a) => S.researched.arch[a.id]).map((a) => a.id);
}

export function researchInfo(S: GameState, cat: TechCat, id: string) {
  const list = CATS[cat] as (ProcessNode | TransistorTech | PackageTech | ArchTech)[];
  let idx = -1;
  let item = list[0];
  for (let i = 0; i < list.length; i++) if (list[i].id === id) { idx = i; item = list[i]; }
  const cost = cat === 'node' ? (item as ProcessNode).cost : cat === 'pkg' ? (item as PackageTech).cost0 : item.cost;
  const days = item.days;
  const done = !!S.researched[cat][id];
  const active = S.researching.some((r) => r.cat === cat && r.id === id);
  let reason: string | null = null;
  if (!done && !active) {
    if (gameYear(S) < item.year) reason = 'year';
    else if (cat === 'arch' ? ((item as ArchTech).req && !S.researched.arch[(item as ArchTech).req!]) : (idx > 0 && !S.researched[cat][list[idx - 1].id])) reason = 'prereq';
    else if (cat === 'trans' && !S.researched.node[NODES[(item as TransistorTech).minNode].id]) reason = 'node';
    else if (S.researching.length >= 3) reason = 'slots';
    else if (S.company.cash < cost) reason = 'cash';
  }
  return { item, cost, days, done, active, reason, can: !done && !active && !reason };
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
