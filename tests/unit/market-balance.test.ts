import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { FIRST_USE_SLIP } from '../../src/data/research';
import { defaultSpec, deserialize, dispatch, newGame, planDesign, replay, serialize, step } from '../../src/sim';
import { maturity } from '../../src/sim/research/model';
import { smartDraft } from '../../src/sim/design/smart';
import { specFitsReq } from '../../src/sim/contracts/eval';

it.each([1, 2] as const)('preserves co-development timing under dynamic market rules %i', marketRules => {
  const S = newGame({ seed: 8919, difficulty: 'normal', dynamicMarket: true, marketRules });
  const spec = { ...defaultSpec(S), node: '6um' };
  const base = planDesign(S, { ...spec });
  expect(dispatch(S, { t: 'research', cat: 'node', id: spec.node }).ok).toBe(true);
  expect(maturity(S, 'node', '10um')).toBe('volume');
  expect(maturity(S, 'node', spec.node)).toBe(marketRules === 2 ? 'proto' : 'volume');
  expect(dispatch(S, { t: 'design', spec }).ok).toBe(true);
  const overlap = marketRules === 2 ? 1 + FIRST_USE_SLIP : 1;
  expect(S.projects[0].days).toBe(Math.round(Math.round(base.rdDays * overlap) * overlap));
  expect(S.projects[0].est.rdCost).toBeCloseTo(base.rdCost * overlap);
  step(S, 90);
  const loaded = deserialize(serialize(S));
  expect(loaded.setup?.marketRules).toBe(marketRules === 2 ? 2 : undefined);
  const rebuilt = replay(loaded.setup!, loaded.log!, loaded.day);
  expect(JSON.parse(serialize(rebuilt)).state).toEqual(JSON.parse(serialize(loaded)).state);
});

it.each([0, 0.5, 1, 3])('scales co-development rework with a lead of %f years and stops at one year', ahead => {
  const S = newGame({ seed: 8919, dynamicMarket: true });
  const spec = { ...defaultSpec(S), node: '6um' };
  const base = planDesign(S, { ...spec });
  expect(dispatch(S, { t: 'research', cat: 'node', id: spec.node }).ok).toBe(true);
  S.researching[0].ahead = ahead;
  const planned = planDesign(S, { ...spec });
  const factor = 1 + 0.05 * Math.min(1, ahead);
  expect(planned.rdCost).toBeCloseTo(base.rdCost * factor);
  expect(planned.rdDays).toBe(Math.round(Math.round(base.rdDays * factor) * (1 + FIRST_USE_SLIP)));
  expect(planDesign(S, defaultSpec(S)).fresh ?? []).not.toContain('node:6um');
  expect(dispatch(S, { t: 'rcancel', cat: 'node', id: spec.node }).ok).toBe(true);
  expect(planDesign(S, { ...spec }).rdCost).toBe(base.rdCost);
});

it('limits new market rules to fresh dynamic economies', () => {
  expect(newGame({ seed: 1 }).setup?.marketRules).toBeUndefined();
  expect(newGame({ seed: 1, dynamicMarket: true, rivalCosts: false }).setup?.marketRules).toBeUndefined();
  expect(newGame({ seed: 1, dynamicMarket: true }).setup?.marketRules).toBe(2);
});

it('retains a single-die option for low-power tenders after unlocking 3D', () => {
  const fixture = new URL('../fixtures/save-0.0.5b-audit058-2016.json', import.meta.url);
  const S = deserialize(readFileSync(fixture, 'utf8'));
  S.day = 19000; // 2023, with LGA and MCM already available in the fixture
  S.setup = newGame({ seed: 1, dynamicMarket: true }).setup;
  S.researched.pkg['3D'] = true;
  const req = { minPerf: 100000, maxPower: 8, maxTemp: 85, maxPrice: 500, pkgClass: 'desktop' } as const;
  const pick = smartDraft(S, req);
  expect(pick.spec.pkg).toBe('LGA');
  expect(specFitsReq(pick.spec, pick.eval, req).ok).toBe(true);
  expect(pick.eval.unitCost).toBeLessThan(20);
});
