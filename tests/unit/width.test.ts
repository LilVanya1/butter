import { expect, it } from 'vitest';
import { defaultSpec, deserialize, dispatch, newGame, planDesign, sameDesign, serialize } from '../../src/sim';
import { compareWidths } from '../../src/sim/design/width';
import { releaseProduct } from '../../src/sim/projects/actions';

function setup() {
  const S = newGame({ seed: 68 });
  S.day = 40 * 365;
  S.company.cash = 10e9;
  S.researched.arch.x64 = true;
  S.researched.node['22nm'] = true;
  S.researched.trans.CMOS = true;
  S.researched.pkg.LGA = true;
  const draft = { ...defaultSpec(S), area: 60, freq: 1200, name: 'Core' };
  return { S, draft };
}

it('keeps old defaults and gates compact cores behind the 64-bit research', () => {
  const S = newGame({ seed: 68 });
  const a = defaultSpec(S);
  const b = { ...a, compact32: true };
  expect(planDesign(S, b)).toEqual(planDesign(S, a));
  expect(b).toEqual(a);
  expect(dispatch(S, { t: 'design', spec: a }).ok).toBe(true);
  const product = releaseProduct(S, S.projects.shift()!);
  const original = JSON.stringify(product.spec);
  S.researched.arch.x64 = true;
  const derivative = { ...product.spec, base: product.id, compact32: true };
  planDesign(S, derivative);
  expect(derivative.arch).not.toContain('x64');
  expect(derivative.compact32).toBeUndefined();
  expect(JSON.stringify(product.spec)).toBe(original);
});

it('trades power and development costs for performance on the same die', () => {
  const { S, draft } = setup();
  const before = JSON.stringify(S);
  const { narrow, wide, saving } = compareWidths(S, draft);
  expect(JSON.stringify(S)).toBe(before);
  expect(draft).not.toHaveProperty('compact32');
  expect(narrow.reason).toBeUndefined();
  expect(wide.estimate).toEqual(planDesign(S, { ...draft }));
  expect(saving).toBeGreaterThan(0);
  expect(narrow.estimate.power).toBeLessThan(wide.estimate.power);
  expect(narrow.estimate.perf).toBeLessThan(wide.estimate.perf);
  expect(narrow.estimate.unitCost).toBe(wide.estimate.unitCost);
  expect(narrow.estimate.yield).toBe(wide.estimate.yield);
  expect(sameDesign(draft, { ...draft, compact32: true })).toBe(false);
});

it('only quotes a price premium when both designs qualify for the same order', () => {
  const { S, draft } = setup();
  const req = { minPerf: 0, maxPower: 1e6, maxTemp: 1e6, maxPrice: 1e6 };
  const quote = () => compareWidths(S, draft, { req, units: 500000 });
  const both = quote();
  expect(both.premium).toBe(Math.ceil(both.saving * 100 / 500000) / 100);
  req.maxPower = both.narrow.estimate.power;
  expect(quote().wide.reason).toBe('reqPower');
  expect(quote().narrow.reason).toBeUndefined();
  expect(quote().premium).toBeUndefined();
  req.maxPower = both.wide.estimate.power;
  req.minPerf = both.wide.estimate.perf;
  expect(quote().narrow.reason).toBe('reqPerf');
  expect(quote().wide.reason).toBeUndefined();
  expect(quote().premium).toBeUndefined();
});

it.each([true, false])('keeps compact32=%s through command log, save, launch and derivative', compact32 => {
  const { S, draft } = setup();
  const cmd = { t: 'design' as const, spec: { ...draft, compact32 } };
  const preview = planDesign(S, { ...cmd.spec });
  expect(dispatch(S, cmd).ok).toBe(true);
  expect(S.projects[0].est).toEqual(preview);
  const copy = setup().S;
  expect(dispatch(copy, S.log!.at(-1)!.c).ok).toBe(true);
  expect(copy.projects).toEqual(S.projects);
  const loaded = deserialize(serialize(S));
  const product = releaseProduct(loaded, loaded.projects.shift()!);
  expect(product.spec.arch?.includes('x64')).toBe(!compact32);
  expect(product.power).toBeCloseTo(preview.power, 5);
  const child = { ...product.spec, base: product.id, compact32: !compact32 };
  planDesign(loaded, child);
  expect(!!child.compact32).toBe(compact32);
  expect(child.arch).toEqual(product.spec.arch);
});
