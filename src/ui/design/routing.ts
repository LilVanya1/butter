import type { DieModel } from '../../sim/design/floorplan/layout';
import type { BlockLink } from '../../types/floorplan';

export type Point = { x: number; y: number };
type Box = Point & { id: string; width: number; height: number };
type Route = BlockLink & { points: Point[] };
type Region = Pick<Box, 'width' | 'height'> & {
  minW: number; minH: number;
  put: (x: number, y: number, w: number, h: number) => void;
};

// Schematic only. Preserve the slicing tree, reserving room around each leaf
// for tracks and inside it for the label. Never change the actual silicon area.
function channels(model: DieModel, order: string[], margin: number) {
  const boxes: Box[] = [];
  function size(node: DieModel['tree']): Region {
    if (typeof node === 'number') {
      const id = order[node];
      const shape = model.shapes.get(id)!;
      return {
        width: shape.width, height: shape.height, minW: 10 + 2 * margin, minH: 6 + 2 * margin,
        put(x: number, y: number, w: number, h: number) {
          boxes.push({ id, x: x + margin, y: y + margin, width: w - 2 * margin, height: h - 2 * margin });
        },
      };
    }
    const a = size(node.a), b = size(node.b);
    const v = node.vertical;
    return {
      width: v ? a.width + b.width : Math.max(a.width, b.width),
      height: v ? Math.max(a.height, b.height) : a.height + b.height,
      minW: v ? a.minW + b.minW : Math.max(a.minW, b.minW),
      minH: v ? Math.max(a.minH, b.minH) : a.minH + b.minH,
      put(x: number, y: number, w: number, h: number) {
        const first = v ? a.minW + Math.round((w - a.minW - b.minW) * a.width / (a.width + b.width))
          : a.minH + Math.round((h - a.minH - b.minH) * a.height / (a.height + b.height));
        a.put(x, y, v ? first : w, v ? h : first);
        if (v) b.put(x + first, y, w - first, h);
        else b.put(x, y + first, w, h - first);
      },
    };
  }
  const root = size(model.tree);
  const width = Math.max(100, root.minW), height = Math.max(96, root.minH);
  root.put(0, 0, width, height);
  return { boxes, width, height };
}

// A grid point has two independent tracks. Straight crossings are legal;
// a bend reserves both layers, so a crossing can never look like a junction.
const H = 1, V = 2, blocked = H | V;
function makeRouter(grid: ReturnType<typeof channels>) {
  const { width, height, boxes } = grid;
  const occupied = new Uint8Array(width * height);
  const clearance = new Uint8Array(occupied.length);
  const ports = new Map<string, number[]>();
  for (const b of boxes) {
    const list: number[] = [];
    for (let y = b.y - 1; y <= b.y + b.height + 1; y++) {
      clearance.fill(1, y * width + b.x - 1, y * width + b.x + b.width + 2);
    }
    for (let y = 0; y <= b.height; y++) for (let x = 0; x <= b.width; x++) {
      const p = (b.y + y) * width + b.x + x;
      occupied[p] = blocked;
      // The low bit of each search state selects horizontal (0) or vertical (1).
      if ((x === 0 || x === b.width) && y > 0 && y < b.height) list.push(2 * p);
      if ((y === 0 || y === b.height) && x > 0 && x < b.width) list.push(2 * p + 1);
    }
    ports.set(b.id, list);
  }
  const used = new Set<number>();
  const costs = new Int32Array(2 * occupied.length);
  const prev = new Int32Array(costs.length);
  const goals = new Uint8Array(costs.length);
  function bias(state: number, b: Box) {
    const p = state >> 1;
    const distance = state & 1 ? (p % width - b.x) / b.width : (Math.floor(p / width) - b.y) / b.height;
    return Math.round(12 * Math.abs(distance - .5));
  }

  return (from: Box, to: Box) => {
    // Multi-source Dijkstra with integer distance buckets. A via costs three
    // track pitches. Penalise crossings without routing through a macro.
    const queue: number[][] = [];
    costs.fill(0x7fffffff);
    goals.fill(0);
    function offer(state: number, cost: number, parent: number) {
      if (cost >= costs[state]) return;
      costs[state] = cost;
      prev[state] = parent;
      (queue[cost] ??= []).push(state);
    }
    for (const s of ports.get(from.id)!) if (!used.has(s)) offer(s, bias(s, from), -1);
    for (const s of ports.get(to.id)!) if (!used.has(s)) goals[s] = 1;
    let best = Infinity, end = -1;
    for (let d = 0; d < queue.length && d < best; d++) {
      for (const s of queue[d] ?? []) {
        if (costs[s] !== d) continue;
        if (goals[s]) {
          const cost = d + bias(s, to);
          if (cost < best) { best = cost; end = s; }
          continue;
        }
        const p = s >> 1, axis = s & 1;
        if (!occupied[p]) offer(s ^ 1, d + 6, s);
        const stride = axis ? width : 1;
        for (const step of [-stride, stride]) {
          const q = p + step;
          if (q < width || q >= occupied.length - width || q % width === 0 || q % width === width - 1) continue;
          const next = q * 2 + axis;
          if (goals[next] || !(occupied[q] & (axis ? V : H))) {
            const penalty = occupied[q] && !goals[next] ? 5 : clearance[q];
            offer(next, d + 2 + penalty, s);
          }
        }
      }
    }
    if (end === -1) return null;
    const points: Point[] = [];
    for (let s = end; s >= 0; s = prev[s]) {
      const p = s >> 1;
      occupied[p] |= (s & 1) ? V : H;
      if (s === end || prev[s] === -1 || (prev[s] >> 1) === p) {
        points.push({ x: p % width, y: Math.floor(p / width) });
        if (s === end || prev[s] === -1) used.add(s);
      }
    }
    return points.reverse();
  };
}

export function routeDie(model: DieModel, order: string[]) {
  // Route the entire netlist before any selection filter. Keep strong local
  // connections short and retry with wider channels if a pin is isolated.
  const links = [...model.links].sort((a, b) => b.weight - a.weight);
  for (const margin of [4, 6, 9]) {
    const grid = channels(model, order, margin);
    const byId = new Map(grid.boxes.map(b => [b.id, b]));
    const connect = makeRouter(grid);
    const routes: Route[] = [];
    for (const link of links) {
      const points = connect(byId.get(link.from)!, byId.get(link.to)!);
      if (!points) break;
      routes.push({ ...link, points });
    }
    if (routes.length === links.length) return { ...grid, routes };
  }
  throw new Error('Insufficient routing channels');
}
