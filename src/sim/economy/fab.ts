import { fxMul } from '../founder';
import { CAPEX_WSPM } from '../../data/demand';
import { WAFERS_PER_LINE_MONTH } from '../../data/economy';
import { NODES } from '../../data/nodes';
import type { ProcessNode } from '../../data/types';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { effectiveFoundryLines } from '../foundry/capacity';
import { logInterp } from '../math';
import { waferPrice } from '../design/yield';

export function bestNode(S: GameState): ProcessNode {
  let b = NODES[0];
  NODES.forEach((n) => { if (S.researched.node[n.id]) b = n; });
  return b;
}

export function waferSize(S: GameState): number {
  let w = 50;
  NODES.forEach((n) => { if (S.researched.node[n.id] && n.wafer > w) w = n.wafer; });
  return w;
}

export function lineCostNode(node: ProcessNode): number {
  return WAFERS_PER_LINE_MONTH * logInterp(CAPEX_WSPM, node.year);
}

export function lineCost(S: GameState): number {
  return lineCostNode(bestNode(S)) * fxMul(S, 'lineCost');
}

export function lineOpexNode(node: ProcessNode, yf: number): number {
  return WAFERS_PER_LINE_MONTH * 0.1 * waferPrice(node, yf) / 30 + lineCostNode(node) / (7 * 365);
}

export function lineOpex(S: GameState): number {
  return lineOpexNode(bestNode(S), gameYf(S)) * fxMul(S, 'lineOpex');
}

export function capacity(S: GameState): number {
  return effectiveFoundryLines(S) * WAFERS_PER_LINE_MONTH;
}
