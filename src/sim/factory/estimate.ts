import { WAFERS_PER_LINE_MONTH } from '../../data/economy';
import { NODES } from '../../data/nodes';
import type { ProcessNode } from '../../data/types';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { bestNode, lineCostNode, lineOpexNode } from '../economy/fab';
import { fxMul } from '../founder';
import { effectiveFoundryLines } from '../foundry/capacity';

// Equipment families and planning assumptions from docs/FAB-0.1.md.
// A line is an accounting unit, not one physical exposure tool.
export function lithography(nm: number) {
  if (nm >= 10000) return 'contact';
  if (nm >= 2000) return 'projection';
  if (nm >= 800) return 'stepper';
  if (nm >= 350) return 'iline';
  if (nm >= 130) return 'krf';
  if (nm >= 45) return 'arf';
  if (nm >= 7) return 'immersion';
  return 'euv';
}

const room = (node: ProcessNode) => node.wafer <= 150 ? 150 : node.wafer;
const valid = (lines: number) => Number.isSafeInteger(lines) && lines > 0;
const capital = (S: GameState, node: ProcessNode, n: number) => lineCostNode(node) * fxMul(S, 'lineCost') * n;

export function quoteExpansion(S: GameState, count: number) {
  const node = bestNode(S);
  const n = valid(count) ? count : 0;
  const total = capital(S, node, n);
  const building = total * 0.25, exposure = total * 0.45, processing = total * 0.20;
  const inspection = total - building - exposure - processing;
  const current = effectiveFoundryLines(S);
  const after = S.foundry?.bizModel === 'fabless' ? n : current + n;
  return {
    node, n, room: room(node), tool: lithography(node.nm), total,
    parts: { building, exposure, processing, inspection },
    cashAfter: S.company.cash - total,
    wafersBefore: current * WAFERS_PER_LINE_MONTH, wafersAfter: after * WAFERS_PER_LINE_MONTH,
    upkeep30: lineOpexNode(node, gameYf(S)) * fxMul(S, 'lineOpex') * n * 30,
    // Guard UI resubmissions without changing the historical command syntax.
    revision: [S.day, node.id, S.fab.lines, S.foundry?.leasedOutLines ?? 0, current, n].join('/'),
  } as const;
}

/** Planning only. Until lots are persisted, treat the selected lines as one representative room. */
export function compareGeneration(S: GameState, count: number) {
  const source = bestNode(S);
  const target = NODES[source.idx + 1];
  if (!target || !valid(count) || count > S.fab.lines - (S.foundry?.leasedOutLines ?? 0)) return;
  const total = capital(S, target, count);
  const buildingChange = room(source) !== room(target) || (source.nm > 5 && target.nm <= 5);
  const toolChange = source.wafer !== target.wafer || lithography(source.nm) !== lithography(target.nm);
  const change = buildingChange ? 'rebuild' : toolChange ? 'refit' : 'qualify';
  const days = buildingChange ? 270 : toolChange ? 120 : 30;
  const cost = total * (buildingChange ? 0.90 : toolChange ? 0.75 : 0.10);
  return {
    source, target, tool: lithography(target.nm), change, days, cost,
    newRoom: { cost: total, days: 360 },
    offline: count * WAFERS_PER_LINE_MONTH,
    breakEven30: (total - cost) * 30 / days,
  } as const;
}
