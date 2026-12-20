import { expect, it } from 'vitest';
import { defaultSpec, deserialize, dispatch, newGame, planDesign, replay, sameDesign, serialize, step } from '../../src/sim';
import { dieModel, exchange, improveLayout, placeDie, validLayout } from '../../src/sim/design/floorplan/layout';
import { floorplanCost } from '../../src/sim/design/floorplan/metrics';
import type { DesignSpec } from '../../src/types/design';

const early = defaultSpec(newGame({ seed: 56 }));
const modern: DesignSpec = {
  ...early, node: '5nm', trans: 'CMOS', pkg: 'MCM', area: 300, cores: 32, arch: ['mc', 'ooo', 'simd'],
  feat: [], l1: 64, l2: 256, l3: 16384, igpu: true, npu: true, fpu: true,
};

it('uses actual silicon area, including the SRAM density cap and chiplet count', () => {
  const die = dieModel(modern);
  expect(die.dies).toBe(4);
  expect(die.parts.reduce((n, p) => n + p.area, 0)).toBeCloseTo(75);
  expect(die.parts.filter(p => p.id.startsWith('ALU')).reduce((n, p) => n + p.count, 0)).toBe(8);
  expect(die.parts.find(p => p.id === 'L3')!.area).toBeCloseTo(16384 * 8192 * 6.5 / 80e6 / 4);
  expect(die.order).toEqual(expect.arrayContaining(['CTRL', 'REG', 'OOO', 'SIMD', 'FPU', 'GPU', 'NPU', 'L1', 'L2', 'L3']));
  expect(placeDie(die, die.order).fill).toBe(1);
});

it('does not place external or stacked cache on the logic plane', () => {
  const first = dieModel({ ...early, feat: [], l2: 1 });
  expect(first.order).toEqual(['ALU', 'CTRL', 'REG']);
  expect(first.externalL2).toBe(true);
  const stack = dieModel({ ...modern, pkg: '3D' });
  expect(stack.stackedL3).toBe(true);
  expect(stack.order).not.toContain('L3');
  expect(stack.order).toContain('L2');
});

it('repacks all exchanges without overlap, omitted blocks or changes to die contents', () => {
  const model = dieModel(modern);
  const base = placeDie(model, model.order);
  const size = (block: typeof base.blocks[number]) => block.width * block.height;
  for (const id of model.order) {
    const next = placeDie(model, exchange(model.order, id, 'REG'));
    expect(next.blocks.map(size).sort()).toEqual(base.blocks.map(size).sort());
    expect(next.fill).toBeLessThanOrEqual(1);
    expect(next.metrics.hotspots.size).toBe(model.parts.length);
  }
});

it.each(['balanced', 'wire', 'area', 'thermal'] as const)('searches deterministically for %s without worsening its score', profile => {
  const model = dieModel(modern);
  const base = placeDie(model, model.order).metrics;
  const order = improveLayout(model, model.order, profile);
  expect(order).toEqual(improveLayout(model, model.order, profile));
  expect(validLayout(model, { version: 1, order })).toBe(true);
  const plan = placeDie(model, order);
  expect(plan.fill).toBeGreaterThanOrEqual(0.8);
  expect(floorplanCost(plan.metrics, base, profile)).toBeLessThanOrEqual(1);
});

it('rejects stale, repeated and fabricated block IDs before logging the command', () => {
  const S = newGame({ seed: 56 });
  for (const order of [['ALU'], ['ALU', 'ALU', 'REG'], ['GPU', 'REG', 'CTRL']]) {
    const spec = { ...early, layout: { version: 1 as const, order } };
    expect(dispatch(S, { t: 'design', spec }).reason).toBe('layoutInvalid');
  }
  expect(S.log).toHaveLength(0);
  expect(S.projects).toHaveLength(0);
});

it('keeps the approved map through dispatch, launch, save/reload and replay without changing economics', () => {
  const S = newGame({ seed: 56 });
  const spec = { ...early, layout: { version: 1 as const, order: ['CTRL', 'ALU', 'REG'] } };
  expect(planDesign(S, { ...spec })).toEqual(planDesign(S, { ...early }));
  expect(sameDesign(spec, early)).toBe(false);
  expect(dispatch(S, { t: 'design', spec }).ok).toBe(true);
  step(S, 500);
  const product = S.products[0];
  expect(product.spec.layout).toEqual(spec.layout);
  const loaded = deserialize(serialize(S));
  expect(loaded.products[0].spec.layout).toEqual(spec.layout);
  const child = { ...early, base: product.id, layout: { version: 1 as const, order: ['REG', 'CTRL', 'ALU'] } };
  planDesign(loaded, child);
  expect(child.layout).toEqual(spec.layout);
  const repeated = replay(S.setup!, S.log!, S.day);
  expect(JSON.parse(serialize(repeated)).state).toEqual(JSON.parse(serialize(S)).state);
});
