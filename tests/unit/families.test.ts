import { PACKAGES } from '../../src/data/packages';
import { packageStyle } from '../../src/ui/tabs/PackageView';
import { evalDesign } from '../../src/sim/design/eval';
import { replay,serialize } from '../../src/sim';
import { checkState } from '../deep/invariants';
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

import { gradeMix } from '../../src/sim/production/grades';
it('shares output and rejects duplicate grades',()=>{
  const {S,p}=fixture();
  const c={t:'grade',pid:p.id,freq:p.spec.freq/2,price:20} as const;
  expect(dispatch(S,c).ok).toBe(true);
  expect(dispatch(S,c).ok).toBe(false);
  const mix=gradeMix(S,S.products);
  expect(mix.reduce((a,b)=>a+b,0)).toBeCloseTo(1);
  expect(S.products[1].gradeOf).toBe(p.id);
  expect(S.products[1].name).toContain(String(c.freq));
});

it('reminds twice before a planned design',()=>{
  const {S,series}=fixture();
  dispatch(S,{t:'roadmap',seriesId:series.id,date:S.day+181,name:'North 2'});
  step(S,91);
  expect(S.news.filter(n=>n.k==='milestone').map(n=>n.p.days)).toEqual([90,180]);
  dispatch(S,{t:'design',spec:{...defaultSpec(S),seriesId:series.id,name:'North 2'}});
  expect(S.seriesPlan?.[0].done).toBe(true);
});

it('selects contacts for every supported package and distinguishes early ceramic DIP',()=>{
  expect(PACKAGES.map(x=>packageStyle(x.id,x.year))).toEqual(['ceramic','leaded','pins','balls','pins','lands','lands','lands']);
  expect(packageStyle('DIP',1985)).toBe('plastic');
});

it('accounts for every simulated transistor in the die view',()=>{
  const {p}=fixture();
  const parts:Record<string,number>={};
  const e=evalDesign({...p.spec,cores:4,l1:16,l2:64,l3:512,node:'90nm',area:150,fpu:true,igpu:true,npu:true},2006,undefined,parts);
  expect(Object.values(parts).reduce((a,b)=>a+b,0)).toBeCloseTo(e.transistors);
  expect(parts.SRAM).toBeGreaterThan(0);
});

it('replays grades, an active price plan and tutorial progress without changing the state',()=>{
  const {S,p}=fixture();
  for(const k of [.9,.8,.7]) expect(dispatch(S,{t:'grade',pid:p.id,freq:p.spec.freq*k,price:20}).ok).toBe(true);
  expect(dispatch(S,{t:'grade',pid:p.id,freq:p.spec.freq*.6,price:10}).ok).toBe(false);
  dispatch(S,{t:'tutorial',action:'next'});
  dispatch(S,{t:'schedule',pid:p.id,day:S.day+5,price:88});
  dispatch(S,{t:'schedule',pid:p.id,day:S.day+120});
  step(S,35);
  expect(checkState(S)).toEqual([]);
  const copy=replay(S.setup!,S.log!,S.day);
  expect(JSON.parse(serialize(copy)).state).toEqual(JSON.parse(serialize(S)).state);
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
