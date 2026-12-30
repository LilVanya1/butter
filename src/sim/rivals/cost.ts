import { SEG_AREA_K, TYPICAL_AREA } from '../../data/demand';
import { WAFERS_PER_LINE_MONTH } from '../../data/economy';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { TRANSISTORS } from '../../data/transistors';
import type { Rival } from '../../types/state';
import { defectDensity, diesPerWafer, maxFreq, murphyYield, yieldAndCost } from '../design/yield';
import { lineCostNode, lineOpexNode } from '../economy/fab';
import { marketValue } from '../economy/books';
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
  if (r.retainedPeak !== undefined) {
    const profit = r.profit12?.reduce((a,b)=>a+b,0) ?? 0;
    return marketValue(r.cash - (r.debt || 0), rev, profit, r.brand);
  }
  return Math.max(0, r.cash - (r.debt || 0) + rev * 2.4 + r.brand * 170000);
}

/**
 * T-28 (audit 058 #14): a rival's bank credit line. Real chip makers rode out losses on credit and parent money
 * rather than showing a negative bank balance (Intel's 1986 loss, AMD 1986 and 2008, National 1985) — so a rival draws
 * on a revolver sized by its revenue; a backed company (part of a conglomerate or with a strategic investor, e.g. IBM's
 * 12 % of Intel in 1982–83) gets twice the line. Only when the line is used up does the cash go negative.
 */
export const RIVAL_CREDIT = { revShare: 0.5, base: 15e6, backedMult: 2, rate: 0.1, cutAbove: 0.5, keepMonths: 6 } as const;

export function rivalCreditLimit(r: Rival): number {
  const rev = r.rev12.reduce((a, b) => a + b, 0);
  return (RIVAL_CREDIT.revShare * rev + RIVAL_CREDIT.base) * (r.backed ? RIVAL_CREDIT.backedMult : 1);
}

/** Draw on the line so the balance does not go below zero (daily, after costs). */
export function rivalDraw(r: Rival): void {
  if (r.cash >= 0) return;
  const room = rivalCreditLimit(r) - (r.debt || 0);
  if (room > 0) {
    const d = Math.min(room, -r.cash);
    r.debt = (r.debt || 0) + d;
    r.cash += d;
  }
  // the parent company covers the rest (and cuts capacity monthly while the line is over half used)
  if (r.cash < 0 && r.backed) r.cash = 0;
}

/** Monthly: interest, repayment out of surplus, cost cutting while more than half the line is used. */
export function rivalCreditMonthly(r: Rival, opexM: number): void {
  const debt = r.debt || 0;
  if (debt <= 0) return;
  r.cash -= debt * RIVAL_CREDIT.rate / 12;
  const keep = opexM * RIVAL_CREDIT.keepMonths;
  if (r.cash > keep) {
    const pay = Math.min(debt, (r.cash - keep) * 0.5);
    r.cash -= pay;
    r.debt = debt - pay;
  }
  if ((r.debt || 0) > rivalCreditLimit(r) * RIVAL_CREDIT.cutAbove) r.capacity *= 0.97;
  if ((r.debt || 0) < 1) r.debt = 0;
  rivalDraw(r);
}
