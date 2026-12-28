import { expect, it } from 'vitest';
import { defaultSpec, deserialize, dispatch, newGame, replay, serialize, step } from '../../src/sim';
import { executePlans } from '../../src/sim/products/lifecycle';
import { netDrivers } from '../../src/ui/chrome/Returns';

function shipped() {
  const S = newGame({difficulty:'easy', seed:11, histRivals:false});
  expect(dispatch(S, {t:'design',spec:defaultSpec(S)}).ok).toBe(true);
  step(S,400);
  const p = S.products[0];
  return {S,p,ids:[p.id]};
}

it('restores a margin rule, honours a pending price and replays the portfolio', () => {
  const {S,p,ids} = shipped();
  expect(dispatch(S,{t:'portfolio',ids,action:'margin',target:45}).ok).toBe(true);
  expect(1-p.unitCost/p.price).toBeGreaterThanOrEqual(.45 - 1e-10);
  expect(dispatch(S,{t:'schedule',pid:p.id,day:S.day+5,price:42}).ok).toBe(true);
  const loaded = deserialize(serialize(S));
  expect(loaded.products[0].marginTarget).toBe(45);
  step(loaded,8);
  expect(loaded.products[0].price).toBe(42);
  expect(loaded.products[0].marginTarget).toBeUndefined();
  step(S,8);
  const rebuilt = replay(S.setup!,S.log!,S.day);
  expect(JSON.parse(serialize(rebuilt)).state).toStrictEqual(JSON.parse(serialize(S)).state);
});

it('rejects stale batches and invalid margins without a partial write or log entry', () => {
  const {S,p,ids} = shipped();
  const before = structuredClone(S);
  for (const target of [-1,96,NaN,1.5,Infinity]) expect(dispatch(S,{t:'portfolio',action:'margin',target,ids}).ok).toBe(false);
  for (const list of [[],[p.id,9999],[p.id,p.id]]) expect(dispatch(S,{t:'portfolio',ids:list,action:'watch'}).ok).toBe(false);
  expect(S).toStrictEqual(before);
  dispatch(S,{t:'portfolio',ids,action:'margin',target:50});
  dispatch(S,{t:'price',pid:p.id,v:100});
  expect(p.marginTarget).toBeUndefined();
});

it('waits for the shelf to clear and respects a scheduled end date', () => {
  const {S,p,ids} = shipped();
  p.monthlyUnits = [100,24,31];
  p.avgSales = 2; p.stock = 15;
  expect(dispatch(S,{t:'portfolio',ids,action:'watch'}).ok).toBe(true);
  executePlans(S);
  expect(p.status).toBe('sale');
  p.eolPlan = S.day + 5;
  p.stock = 0;
  executePlans(S);
  expect(p.status).toBe('sale');
  delete p.eolPlan;
  executePlans(S);
  expect(p.status).toBe('disc');
  expect(p.retireOnDecline).toBeUndefined();
});

it('bridges net income including an expense present in just one month', () => {
  const a = {y:1971,m:1,income:120,expense:80,net:40,expenseTotals:{fab:60,design:20}};
  const b = {y:1971,m:2,income:140,expense:100,net:40,expenseTotals:{fab:60,lab:40}};
  expect(netDrivers(a,b).map(r=>r.value)).toEqual([-40,20,20]);
});
