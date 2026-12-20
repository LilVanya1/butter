import type { BlockLink, FloorplanMeasurement, FloorplanMetrics, FloorplanProfile, PlacedBlock } from '../../../types/floorplan';

const weights: Record<FloorplanProfile, FloorplanMetrics> = {
  balanced: { area: 0.34, wire: 0.33, heat: 0.33 },
  area: { area: 0.70, wire: 0.20, heat: 0.10 },
  wire: { area: 0.15, wire: 0.70, heat: 0.15 },
  thermal: { area: 0.15, wire: 0.20, heat: 0.65 },
};

function compareId(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sharedEdge(a: PlacedBlock, b: PlacedBlock): number {
  const dx = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const dy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (dx > 0 && dy > 0) throw new RangeError(`Overlapping blocks: ${a.id}, ${b.id}`);
  if (dx < 0 || dy < 0) return 0;
  return dx + dy;
}

function nonnegative(value: number) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError('Invalid floorplan metric');
  return value;
}

export function measureFloorplan(blocks: readonly PlacedBlock[], links: readonly BlockLink[]): FloorplanMeasurement {
  if (!blocks.length) throw new RangeError('Empty floorplan');
  // Use stable accumulation order even when the layout tree visits blocks in a different order.
  const sorted = [...blocks].sort((a, b) => compareId(a.id, b.id));
  const byId = new Map<string, PlacedBlock>();
  const hotspots = new Map<string, number>();
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const b of sorted) {
    if (!b.id || byId.has(b.id)) throw new RangeError('Missing or duplicate block ID');
    const x2 = b.x + b.width;
    const y2 = b.y + b.height;
    if (![b.x, b.y, x2, y2, b.width + b.height].every(Number.isFinite) || x2 <= b.x || y2 <= b.y) {
      throw new RangeError(`Invalid rectangle: ${b.id}`);
    }
    nonnegative(b.heatDensity);
    left = Math.min(left, b.x);
    top = Math.min(top, b.y);
    right = Math.max(right, x2);
    bottom = Math.max(bottom, y2);
    byId.set(b.id, b);
  }

  let heat = 0;
  const local = sorted.map(b => b.heatDensity);
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      const edge = sharedEdge(a, b);
      if (!edge) continue;
      // Only the neighbour's own density contributes. Do not propagate accumulated heat.
      local[i] += b.heatDensity * (edge / (a.width + a.height) / 2);
      local[j] += a.heatDensity * (edge / (b.width + b.height) / 2);
    }
    hotspots.set(a.id, local[i]);
    heat = Math.max(heat, local[i]);
  }

  let wire = 0;
  const ordered = [...links].sort((a, b) => compareId(a.from, b.from) || compareId(a.to, b.to) || a.weight - b.weight);
  for (const link of ordered) {
    const a = byId.get(link.from);
    const b = byId.get(link.to);
    if (!a || !b) throw new RangeError('Unknown link endpoint');
    const dx = a.x - b.x + (a.width - b.width) / 2;
    const dy = a.y - b.y + (a.height - b.height) / 2;
    wire += nonnegative(link.weight) * (Math.abs(dx) + Math.abs(dy));
  }
  return { area: nonnegative((right - left) * (bottom - top)), wire: nonnegative(wire), heat: nonnegative(heat), hotspots };
}

/** Lower is better. A null result tells the caller to retain the template. */
export function floorplanCost(candidate: FloorplanMetrics, baseline: FloorplanMetrics, profile: FloorplanProfile): number | null {
  const w = weights[profile];
  let sum = 0, total = 0;
  for (const key of ['area', 'wire', 'heat'] as const) {
    const value = nonnegative(candidate[key]);
    const base = nonnegative(baseline[key]);
    if (!base) continue;
    sum += w[key] * (value / base);
    total += w[key];
  }
  return total ? nonnegative(sum / total) : null;
}
