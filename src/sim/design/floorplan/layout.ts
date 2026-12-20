import { nodeById, pkgById } from '../../../data/lookup';
import type { DesignSpec } from '../../../types/design';
import type { BlockLink, DieLayout, FloorplanProfile, PlacedBlock } from '../../../types/floorplan';
import { evalDesign, SRAM_DENSITY_CAP } from '../eval';
import { floorplanCost, measureFloorplan } from './metrics';

interface Macro {
  id: string;
  area: number;
  heatDensity: number;
  count: number;
}

type Cut = number | { vertical: boolean; a: Cut; b: Cut };
const grid = 1_000_000;

// First cut the square in proportion to silicon area. Keep those shapes when exchanging leaves.
function template(parts: Macro[]) {
  const shapes = new Map<string, PlacedBlock>();
  function cut(start: number, end: number, width: number, height: number): Cut {
    if (end - start === 1) {
      const { id, heatDensity } = parts[start];
      shapes.set(id, { id, heatDensity, x: 0, y: 0, width, height });
      return start;
    }
    const total = parts.slice(start, end).reduce((sum, b) => sum + b.area, 0);
    let pivot = start + 1, left = parts[start].area;
    while (pivot < end - 1 && Math.abs(left + parts[pivot].area - total / 2) < Math.abs(left - total / 2)) {
      left += parts[pivot++].area;
    }
    const vertical = width >= height;
    const size = vertical ? width : height;
    const split = Math.max(1, Math.min(size - 1, Math.round(size * left / total)));
    const a = cut(start, pivot, vertical ? split : width, vertical ? height : split);
    const b = cut(pivot, end, vertical ? width - split : width, vertical ? height : height - split);
    return { vertical, a, b };
  }
  const tree = cut(0, parts.length, grid, grid);
  return { tree, shapes };
}

export function dieModel(spec: DesignSpec) {
  const node = nodeById(spec.node);
  const pkg = pkgById(spec.pkg);
  const dies = pkg.chiplet ? 4 : 1;
  const counts: Record<string, number> = {};
  // The block counts are independent of year, clock and wafer size.
  const e = evalDesign(spec, node.year, undefined, counts);
  const parts: Macro[] = [];
  const links: BlockLink[] = [];
  function add(id: string, area: number, heatDensity: number, count = 1) {
    if (area > 0) parts.push({ id, area: area / dies, heatDensity, count });
  }
  function link(from: string, to: string, weight: number) {
    links.push({ from, to, weight });
  }
  const logic = counts.CPU / node.density;
  const cores = Math.max(1, spec.cores | 0);
  const perDie = Math.ceil(cores / dies);
  const groups = Math.min(4, perDie);
  // Functional subdivision is schematic. Never add transistors for features already in CPU.
  const ooo = spec.arch?.includes('ooo') ? 0.12 : 0;
  const simd = spec.arch?.includes('simd') ? 0.13 : 0;
  const bus = ooo ? 'OOO' : 'CTRL';
  for (let i = 0; i < groups; i++) {
    const id = groups === 1 ? 'ALU' : 'ALU' + (i + 1);
    const count = Math.floor((perDie + i) / groups);
    add(id, logic * (0.48 - simd) * count / perDie, 1, count);
    link(id, bus, 3);
    link(id, 'REG', 4);
    if (spec.l1) link(id, 'L1', 3);
    if (counts.FPU) link(id, 'FPU', 2);
    if (simd) link(id, 'SIMD', 2);
  }
  add('CTRL', logic * (0.28 - ooo), 0.5);
  add('REG', logic * 0.24, 0.32);
  add('OOO', logic * ooo, 0.92);
  add('SIMD', logic * simd, 1.08);
  if (ooo) link('CTRL', 'OOO', 3);
  link('CTRL', 'REG', 1);
  add('FPU', counts.FPU / node.density, 1.12);
  add('GPU', counts.GPU / node.density, 0.86);
  add('NPU', counts.NPU / node.density, 0.77);
  const levels = [spec.l1 * cores, e.l2Ext ? 0 : spec.l2 * cores, pkg.stackL3 ? 0 : spec.l3];
  const kb = levels.reduce((a, b) => a + b, 0);
  let previous = 'REG';
  levels.forEach((size, i) => {
    if (!size) return;
    const id = 'L' + (i + 1);
    add(id, counts.SRAM / Math.min(node.density, SRAM_DENSITY_CAP) * size / kb, 0.15);
    link(previous, id, 3 - i);
    previous = id;
  });
  for (const id of ['GPU', 'NPU']) if (counts[id]) link(id, previous, 2);
  const order = parts.map(p => p.id);
  return { parts, order, links, dies, externalL2: !!e.l2Ext, stackedL3: !!(pkg.stackL3 && spec.l3), ...template(parts) };
}

export type DieModel = ReturnType<typeof dieModel>;

export function validLayout(model: DieModel, layout?: DieLayout): layout is DieLayout {
  return layout?.version === 1 && Array.isArray(layout.order) && layout.order.length === model.order.length
    && new Set(layout.order).size === model.order.length && layout.order.every(id => model.shapes.has(id));
}

export function placeDie(model: DieModel, order: readonly string[]) {
  const blocks: PlacedBlock[] = [];
  function pack(cut: Cut, x: number, y: number): { width: number; height: number } {
    if (typeof cut === 'number') {
      const block = { ...model.shapes.get(order[cut])!, x, y };
      blocks.push(block);
      return block;
    }
    const a = pack(cut.a, x, y);
    const b = pack(cut.b, x + (cut.vertical ? a.width : 0), y + (cut.vertical ? 0 : a.height));
    return cut.vertical
      ? { width: a.width + b.width, height: Math.max(a.height, b.height) }
      : { width: Math.max(a.width, b.width), height: a.height + b.height };
  }
  const bounds = pack(model.tree, 0, 0);
  const metrics = measureFloorplan(blocks, model.links);
  return { blocks, ...bounds, metrics, fill: grid * grid / metrics.area };
}

export function exchange(order: string[], a: string, b: string) {
  const next = [...order];
  const i = order.indexOf(a), j = order.indexOf(b);
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

// Deterministic local search for the editor. Only the resulting leaf order is saved.
export function improveLayout(model: DieModel, start: string[], profile: FloorplanProfile) {
  const base = placeDie(model, model.order).metrics;
  const score = (order: string[]) => {
    const layout = placeDie(model, order);
    if (layout.fill < 0.8) return Infinity;
    return floorplanCost(layout.metrics, base, profile)!;
  };
  let best = start, cost = score(start);
  if (cost > 1) { best = model.order; cost = 1; }
  for (let pass = 0; pass < 3; pass++) {
    const current = best;
    for (let i = 0; i < current.length; i++) {
      for (let j = i + 1; j < current.length; j++) {
        const next = exchange(current, current[i], current[j]);
        const value = score(next);
        if (value < cost - 1e-10) { best = next; cost = value; }
      }
    }
    if (best === current) break;
  }
  return best;
}
