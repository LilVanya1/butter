import { expect, it } from 'vitest';
import { defaultSpec, dispatch, newGame, step } from '../../src/sim';
import { recognition, updateFamilies } from '../../src/sim/series/reputation';

import { stage } from '../../src/sim/products/lifecycle';

it('applies scheduled price once, warns and retires on time',()=>{
  const {S,p}=fixture();
  p.monthlyUnits=[100,40,49];
  expect(stage(p)).toBe('decline');
  dispatch(S,{t:'schedule',pid:p.id,day:S.day+2,price:123.45});
  dispatch(S,{t:'schedule',pid:p.id,day:S.day+91});
  step(S,1);
  expect(S.news.some(n=>n.k==='eolPlan')).toBe(true);
  step(S,1);
  expect(p.price).toBe(123.45);
  step(S,89);
  expect(p.status).toBe('disc');
});

function fixture(){
  const S = newGame({difficulty:'easy',seed:11,histRivals:false,name:'Lab',founder:'Dev'});
  dispatch(S,{t:'series.create', name:'North'});
  const series = S.series!.find(s=>s.name==='North')!;
  dispatch(S,{t:'design',spec:{...defaultSpec(S),seriesId:series.id,name:'North 1'}});
  step(S,400);
  return {S,series,p:S.products[0]};
}
it('bounds family recognition and responds to sales and recalls',()=>{
  expect(recognition(10,0)).toBe(0);
  expect(recognition(120,0)).toBe(.05);
  expect(recognition(100,365)).toBe(0);
  const {S,series,p}=fixture();
  series.rep=50;
  p.monthSold=100;
  p.sat=90;
  updateFamilies(S);
  expect(series.rep).toBeGreaterThan(50);
  const before=series.rep;
  p.monthSold=0;
  p.status='recalled';
  updateFamilies(S);
  expect(series.rep).toBeLessThan(before);
});
