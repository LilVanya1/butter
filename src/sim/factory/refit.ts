import { NODES } from '../../data/nodes';
import type { GameState } from '../../types/state';
import type { Command } from '../../types/commands';
import { gameYf } from '../calendar';
import { lineCostNode, lineOpex, lineOpexNode } from '../economy/fab';
import { spend } from '../economy/spend';
import { fxMul } from '../founder';
import { offlineLines } from '../foundry/capacity';
import { lithography } from './estimate';

// One optional dedicated bay. The rest of the plant remains flexible.
// Savings apply only to actual work on this node and decay over seven years.
export const TOOL_LIFE = 7 * 365;
export function condition(S: GameState) {
  const lot = S.fab.refit;
  return lot ? Math.min(1,Math.max(0,1-(S.day-lot.ready)/TOOL_LIFE)) : 0;
}

export function runningOn(S:GameState, node:string) {
  return S.products.reduce((n,p)=>p.spec.node===node ? n+(p.prodLines || 0) : n,0);
}

function saving(S:GameState, node:string, n:number) {
  const match = NODES.find(x=>x.id===node);
  if (!match) return 0;
  const industrial = lineOpexNode(match,gameYf(S))*fxMul(S,'lineOpex')*.7;
  return Math.min(n,runningOn(S,node))*Math.max(0,lineOpex(S)-industrial);
}

export function plantOpex(S:GameState, lines=S.fab.lines) {
  const lot = S.fab.refit;
  const base = lines * lineOpex(S);
  if (!lot || offlineLines(S) || !condition(S)) return base;
  return Math.max(0,base - saving(S,lot.node,Math.min(lines,lot.n))*condition(S));
}

export function quoteRefit(S:GameState, node:string, n:number) {
  const target = NODES.find(x=>x.id===node);
  const own = S.fab.lines-(S.foundry?.leasedOutLines ?? 0);
  if (!target || !S.researched.node[node] || S.foundry?.bizModel==='fabless' ||
      !Number.isSafeInteger(n) || n<=0 || n>own || offlineLines(S)) return;
  const old = NODES.find(x=>x.id===S.fab.refit?.node);
  const change = old && lithography(old.nm)!==lithography(target.nm);
  const days = change ? 120 : 30;
  const cost = Math.round(n*lineCostNode(target)*fxMul(S,'lineCost')*(change ? .25 : .1));
  const ready = S.day + days + 1;
  const revision = [node,n,cost,days,S.fab.lines,own,S.fab.refit?.started].join('/');
  return {node,n,days,cost,ready,revision,saving:saving(S,node,n),running:runningOn(S,node)};
}

export function refit(S:GameState, c:Extract<Command,{t:'refit'}>) {
  const q = quoteRefit(S,c.node,c.n);
  if (!q || c.revision!==q.revision) return {ok:false,reason:'fabQuote'};
  if (S.company.cash < q.cost) return {ok:false,reason:'cash'};
  spend(S,'expansion',q.cost);
  S.fab.refit={node:q.node,n:q.n,started:S.day,ready:q.ready};
  return {ok:true};
}
