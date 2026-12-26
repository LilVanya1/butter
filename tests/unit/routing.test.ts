import { expect, it } from 'vitest';
import { defaultSpec, newGame } from '../../src/sim';
import { dieModel, exchange, improveLayout, type DieModel } from '../../src/sim/design/floorplan/layout';
import { routeDie } from '../../src/ui/design/routing';

const early = defaultSpec(newGame({ seed: 56 }));
const modern = {
  ...early, node: '5nm', trans: 'CMOS', pkg: 'MCM', area: 300, cores: 32, arch: ['mc', 'ooo', 'simd'],
  feat: [], l1: 64, l2: 256, l3: 16384, igpu: true, npu: true, fpu: true,
};

function inspect(model: DieModel, order: string[]) {
  const { boxes, routes, width, height } = routeDie(model, order);
  expect(boxes.map(b => b.id)).toEqual(order);
  expect(routes.map(({ from, to, weight }) => ({ from, to, weight }))).toEqual(
    [...model.links].sort((a, b) => b.weight - a.weight));
  const owner = new Map<number, string>();
  const layers = new Set<number>();
  for (const b of boxes) {
    for (let x = b.x; x <= b.x + b.width; x++) for (let y = b.y; y <= b.y + b.height; y++) {
      owner.set(x + width * y, b.id);
    }
  }
  for (const { from, to, points } of routes) {
    expect(points.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < points.length; i++) {
      const a = points[i-1], b = points[i];
      const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
      expect(Math.abs(dx) + Math.abs(dy)).toBe(1);
      const n = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      for (let step = 0; step <= n; step++) {
        const x = a.x + dx * step, y = a.y + dy * step;
        if (x < 0 || y < 0 || x >= width || y >= height) throw Error('off die');
        const p = x + y * width;
        const endpoint = i === 1 && !step ? from : i === points.length - 1 && step === n ? to : undefined;
        if (owner.get(p) !== endpoint) throw Error('blocked track or disconnected pin');
        const key = 2 * p + Math.abs(dy);
        if (layers.has(key)) throw Error('shared track or turn');
        layers.add(key);
      }
    }
  }
}

it('routes each 1971 connection straight across a shared boundary with distinct pins', () => {
  const model = dieModel(early);
  inspect(model, model.order);
  const grid = routeDie(model, model.order);
  expect(grid.routes.map(r => r.points.length)).toEqual([2, 2, 2]);
  expect(routeDie(model, model.order)).toEqual(grid);
});

it('keeps all 27 dense chiplet connections legal after swaps and optimisation', () => {
  const model = dieModel(modern);
  expect(model.links.length).toBe(27);
  for (const id of model.order) inspect(model, exchange(model.order, id, 'REG'));
  for (const profile of ['balanced', 'wire', 'area', 'thermal'] as const) {
    inspect(model, improveLayout(model, model.order, profile));
  }
});

it('handles narrow SRAM banks and excludes cache on other dies', () => {
  for (const pkg of ['3D', 'MCM', 'LGA']) {
    const model = dieModel({ ...modern, l3: 32768, l1: 8, pkg });
    inspect(model, model.order);
    inspect(model, [...model.order].reverse());
  }
});
