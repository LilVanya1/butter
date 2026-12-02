import { NODES } from '../../data/nodes';
import { activeSegments } from '../../data/segments';
import { gameYf } from '../calendar';
import type { SegmentId } from '../../types/ids';
import type { GameState, Rival } from '../../types/state';
import { segAnchor } from '../design/price';
import { frontier } from '../design/price';
import { segById } from '../../data/lookup';
import { diff } from '../economy/books';
import { fmtMoney, fmtPerf } from '../format';
import { clamp, pick, randRange } from '../math';
import { news } from '../tick/news';
import { rivalCapexPerUnit, rivalOpexPerUnit, rivalUnitCost } from './cost';
import { trimLineup } from './init';

function techYear(S: GameState, r: Rival, yf: number): number {
  return yf - r.lag / diff(S).rival - 0.3;
}

export function rivalLaunch(S: GameState, r: Rival, yf: number, segId: SegmentId, reason: string) {
  const seg = segById(segId);
  const ty = techYear(S, r, yf);
  const styleP = r.style === 'perf' ? 1.15 : r.style === 'balanced' ? 1.0 : 0.88;
  const styleC = r.style === 'perf' ? 1.1 : r.style === 'balanced' ? 1.0 : 0.82;
  let perf = frontier(ty) * seg.perfRel * randRange(S, 0.95, 1.3) * styleP * (0.85 + 0.15 * diff(S).rival);
  let yourBest = 0;
  S.products.forEach((p) => { if (p.status === 'sale' && p.seg && (p.seg[segId] || 0) > 0.1) yourBest = Math.max(yourBest, p.perf); });
  if (yourBest > perf) perf = Math.min(yourBest * randRange(S, 0.85, 1.1), frontier(ty) * seg.perfRel * 2.2 * styleP);
  const pr = perf / (frontier(yf) * seg.perfRel);
  let nodeIdx = 0;
  NODES.forEach((n, i) => { if (n.year <= ty) nodeIdx = i; });
  r.nodeIdx = nodeIdx;
  let price = segAnchor(seg, yf) * Math.pow(clamp(pr, 0.3, 3), 0.5) * styleC * randRange(S, 0.9, 1.1);
  const uc = rivalUnitCost(nodeIdx, segId, ty, yf) * randRange(S, 0.9, 1.2);
  const full = uc + rivalOpexPerUnit(yf, nodeIdx);
  const markup = r.style === 'perf' ? 3.2 : r.style === 'balanced' ? 2.4 : 1.8;
  price = Math.max(full * 1.15, Math.min(price, full * markup * randRange(S, 0.9, 1.15)));
  const power = seg.powHalf * randRange(S, 0.15, 0.45);
  r.model++;
  const name = r.prefixName || (r.prefix + (r.id === 'kvant' ? (r.model * 100) : r.id === 'zephyr' ? (r.model * 10) : r.model));
  r.prefixName = '';
  const q = {
    name: String(name), seg: {}, mainSeg: segId, perf, price, unitCost: uc, fullCost: full,
    power, temp: Math.min(30 + power * randRange(S, 0.4, 1.2) / Math.max(1, seg.powHalf / 30), 80),
    launch: S.day, sold: 0, node: NODES[nodeIdx].id,
  };
  r.products.push(q);
  r.lastLaunch = S.day;
  r.nextLaunch = S.day + Math.round(randRange(S, 300, 650) / diff(S).rival);
  trimLineup(r);
  news(S, reason === 'react' ? 'rival_react' : 'rival_launch', { r: r.name, name: q.name, perf: fmtPerf(perf), price: fmtMoney(price) }, 'rival');
  return q;
}

export function pickSegment(S: GameState): SegmentId {
  return pick(S, activeSegments(gameYf(S))).id;
}

export { rivalCapexPerUnit };
