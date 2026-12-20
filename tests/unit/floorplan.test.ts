import { expect, it } from 'vitest';
import { floorplanCost, measureFloorplan } from '../../src/sim/design/floorplan/metrics';
import type { PlacedBlock } from '../../src/types/floorplan';

function square(id: string, x: number, y: number): PlacedBlock {
  return { id, x, y, width: 1, height: 1, heatDensity: id === 'A' || id === 'B' ? 1 : 0 };
}

// Same circuit C—A—B—D. Only A and B dissipate heat.
const links = [
  { from: 'C', to: 'A', weight: 1 },
  { from: 'A', to: 'B', weight: 1 },
  { from: 'B', to: 'D', weight: 1 },
];
const compact = [square('A', 0, 0), square('B', 1, 0), square('D', 0, 1), square('C', 1, 1)];
const short = [square('C', 0, 0), square('A', 1, 0), square('B', 2, 0), square('D', 2, 1)];
const cool = [square('A', 0, 0), square('C', 1, 0), square('B', 1, 1), square('D', 0, 2)];

it('gives each specialised profile a different winner for the same circuit', () => {
  const plans = [compact, short, cool].map(blocks => measureFloorplan(blocks, links));
  expect(plans.map(({ area, wire, heat }) => [area, wire, heat])).toEqual([
    [4, 5, 1.25], [6, 3, 1.25], [6, 5, 1],
  ]);
  for (const [winner, profile] of (['area', 'wire', 'thermal'] as const).entries()) {
    const scores = plans.map(p => floorplanCost(p, plans[0], profile)!);
    expect(scores[winner]).toBeLessThan(Math.min(...scores.filter((_, i) => i !== winner)));
  }
  expect(floorplanCost(plans[1], plans[0], 'balanced')).toBeCloseTo(0.34 * 1.5 + 0.33 * 0.6 + 0.33);
});

it('distinguishes touching edges from diagonal corners on a 2×2 grid', () => {
  const diagonal = [square('A', 0, 0), square('C', 1, 0), square('D', 0, 1), square('B', 1, 1)];
  const ab = [links[1]];
  expect(measureFloorplan(compact, ab)).toMatchObject({ area: 4, wire: 1, heat: 1.25 });
  expect(measureFloorplan(diagonal, ab)).toMatchObject({ area: 4, wire: 2, heat: 1 });
});

it('uses weighted centre distances and the receiving perimeter for partial edges', () => {
  const blocks = [{ ...square('A', -2, 0), width: 2, height: 3 }, square('B', 0, 0), square('C', 0, 1)];
  const m = measureFloorplan(blocks, [{ from: 'A', to: 'B', weight: 3 }]);
  expect(m.wire).toBe(3 * (1.5 + 1));
  expect(m.hotspots.get('A')).toBeCloseTo(1.1);
  expect(m.hotspots.get('B')).toBe(1.25);
  expect(m.hotspots.get('C')).toBe(0.5);
  expect(m.heat).toBe(1.25);
});

it('is invariant to block and link order and leaves inputs untouched', () => {
  const blocks = Object.freeze([...compact]);
  const edges = Object.freeze(links.map((link, i) => ({ ...link, weight: [1e16, 1, 2][i] })));
  const a = measureFloorplan(blocks, edges);
  const b = measureFloorplan([...blocks].reverse(), [...edges].reverse());
  expect(b).toEqual(a);
  expect([...b.hotspots.keys()]).toEqual(['A', 'B', 'C', 'D']);
});

it('renormalises active weights and retains the template if all reference metrics vanish', () => {
  const one = measureFloorplan([square('C', 0, 0)], []);
  expect(one).toMatchObject({ area: 1, heat: 0, wire: 0 });
  expect(floorplanCost({ ...one, area: 2 }, one, 'thermal')).toBe(2);
  expect(floorplanCost(one, { area: 0, wire: 0, heat: 0 }, 'balanced')).toBeNull();
});

it('rejects invalid geometry and connections instead of scoring them', () => {
  const a = square('A', 0, 0);
  expect(() => measureFloorplan([], [])).toThrow();
  expect(() => measureFloorplan([a, square('B', 0.9, 0.9)], [])).toThrow(/Overlapping/);
  expect(() => measureFloorplan([a, square('A', 1, 0)], [])).toThrow(/duplicate/);
  expect(() => measureFloorplan([a], links)).toThrow(/endpoint/);
  for (const patch of [{ width: 0 }, { height: -1 }, { x: Infinity }, { y: NaN }, { heatDensity: -1 }]) {
    expect(() => measureFloorplan([{ ...a, ...patch }], [])).toThrow();
  }
  expect(() => measureFloorplan(compact, [{ ...links[1], weight: -1 }])).toThrow();
});
