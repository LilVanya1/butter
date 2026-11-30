import { SEG_AREA_K, TYPICAL_AREA } from '../../data/demand';
import { WAFERS_PER_LINE_MONTH } from '../../data/economy';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { TRANSISTORS } from '../../data/transistors';
import type { Rival } from '../../types/state';
import { defectDensity, diesPerWafer, maxFreq, murphyYield, yieldAndCost } from '../design/yield';
import { lineCostNode, lineOpexNode } from '../economy/fab';
import { logInterp } from '../math';

function techAt(nodeIdx: number, ty: number) {
  let tr = TRANSISTORS[0];
  let pk = PACKAGES[0];
  TRANSISTORS.forEach((t) => { if (t.year <= ty && t.minNode <= nodeIdx) tr = t; });
  PACKAGES.forEach((p) => { if (p.year <= ty) pk = p; });
  return { node: NODES[nodeIdx], trans: tr, pkg: pk };
}

export function rivalUnitCost(nodeIdx: number, segId: string, ty: number, yf: number): number {
  const tc = techAt(nodeIdx, ty);
  const area = Math.max(4, Math.min(logInterp(TYPICAL_AREA, ty) * (SEG_AREA_K[segId] || 0.5), tc.pkg.maxArea));
  const yc = yieldAndCost({ node: tc.node.id, trans: tc.trans.id, pkg: tc.pkg.id, freq: maxFreq(tc.node, tc.trans) * 0.85, area }, yf, tc.node.wafer);
  return yc.unitCost;
}

function goodPerLineDay(nodeIdx: number, yf: number): number {
  const node = NODES[nodeIdx];
  const area = Math.max(4, logInterp(TYPICAL_AREA, yf) * 0.5);
  const y = murphyYield(area, defectDensity(node, yf));
  return WAFERS_PER_LINE_MONTH / 30 * diesPerWafer(node.wafer, area) * y;
}

export function rivalOpexForDie(yf: number, nodeIdx: number, die: number): number {
  const node = NODES[nodeIdx || 0];
  const y = murphyYield(die, defectDensity(node, yf));
  const good = WAFERS_PER_LINE_MONTH / 30 * diesPerWafer(node.wafer, die) * y;
  return lineOpexNode(node, yf) / Math.max(1, good);
}

export function rivalOpexPerUnit(yf: number, nodeIdx = 0): number {
  return lineOpexNode(NODES[nodeIdx], yf) / goodPerLineDay(nodeIdx, yf);
}

export function rivalCapexPerUnit(yf: number, nodeIdx = 0): number {
  return lineCostNode(NODES[nodeIdx]) / goodPerLineDay(nodeIdx, yf);
}

export function rivalValuation(_S: unknown, r: Rival): number {
  const rev = r.rev12.reduce((a, b) => a + b, 0);
  return Math.max(0, r.cash + rev * 2.4 + r.brand * 170000);
}
