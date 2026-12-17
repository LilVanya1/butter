import { expect, it } from 'vitest';
import { defaultSpec, deserialize, dispatch, interestRate, newGame, replay, serialize, step } from '../../src/sim';
import { respond } from '../../src/sim/rivals/strategy';
import { spawnProcTender } from '../../src/sim/contracts/spawn';
import { achMonthly } from '../../src/sim/achievements';
import { checkState } from '../deep/invariants';

function game(seed=73, dynamicMarket=true) {
  return newGame({seed,dynamicMarket,histRivals:false,difficulty:'easy'});
}

it('keeps the chosen economy across save, load and deterministic replay',()=>{
  for (const dynamic of [true,false]) {
    const S=game(71,dynamic);
    dispatch(S,{t:'design',spec:defaultSpec(S)});
    step(S,1250);
    expect(checkState(S)).toEqual([]);
    expect(S.news.some(n=>n.k==='frontierRecord')).toBe(dynamic);
    expect(!!deserialize(serialize(S)).setup?.dynamicMarket).toBe(dynamic);
    expect(JSON.stringify(replay(S.setup!,S.log!,S.day))).toBe(JSON.stringify(S));
  }
});

it('prices borrowing by uncovered exposure and rejects nonfinite payments',()=>{
  const S=game();
  const base=interestRate(S);
  S.company.debt=S.company.cash+1e6;
  expect(interestRate(S)-base).toBeCloseTo(0.01/365,9);
  for (const v of [Infinity,NaN,-Infinity]) {
    const before=JSON.stringify(S);
    expect(dispatch(S,{t:'repay',v}).ok).toBe(false);
    expect(JSON.stringify(S)).toBe(before);
  }
  S.company.cash=S.company.debt;
  expect(interestRate(S)).toBe(base);
});

function market() {
  const S=game();
  const r=S.rivals[0];
  Object.assign(r,{cash:10000,style:'balanced',util:0.6,nextLaunch:360});
  r.products=[{name:'Core',mainSeg:r.focus,price:112,unitCost:90,fullCost:100,launch:0,perf:1,sold:0,node:'10um',power:1,temp:35,seg:{}}];
  return {S,r};
}

it('defends only contested segments with a margin floor and cooldown',()=>{
  const {S,r}=market();
  respond(S,r,0.2,0.1,100);
  expect(r.response).toBeUndefined();
  S.difficulty='hard';
  respond(S,r,0.2,0.1,100);
  expect(r.response).toBe('price');
  expect(r.products[0].price).toBeCloseTo(110);
  const snapshot=JSON.stringify(S);
  respond(S,r,0.7,0.1,100);
  expect(JSON.stringify(S)).toBe(snapshot);
  S.day=180;
  r.cash=100;
  respond(S,r,0.7,0.1,100);
  expect(r.response).toBe('reserve');
  expect(r.products[0].price).toBeCloseTo(118);
});

it('funds faster launches while respecting historical release dates',()=>{
  const {S,r}=market();
  r.util=1;
  respond(S,r,.6,.1,100);
  expect(r.nextLaunch).toBe(270);
  expect(r.cash).toBe(9940);
  S.day+=180;
  r.hist=true;
  r.delay=1;
  respond(S,r,.6,.1,100);
  expect(r.delay).toBe(0);
  expect(r.cash).toBe(9880);
});

it('generates short pilot orders and efficiency premiums without changing the classic calendar',()=>{
  const found=new Set<string>();
  for (let seed=1;seed<160 && found.size<2;seed++) {
    const [a,b]=[true,false].map(flag=>{
      const S=game(seed,flag);
      S.day=120;
      spawnProcTender(S,1971.33);
      return S.contracts!.tenders[0];
    });
    expect(a.clientId).toBe(b.clientId);
    if (a.titleEn.startsWith('Pilot')) {
      expect(a.durationDays).toBe(365);
      expect(a.unitsTotal).toBeLessThan(b.unitsTotal);
      expect(a.priceDown).toBe(0);
      found.add('pilot');
    }
    if (a.titleEn.startsWith('Low power')) {
      expect(a.req.maxPower).toBeLessThan(b.req.maxPower!);
      expect(a.refPrice).toBeGreaterThan(b.refPrice!);
      found.add('low');
    }
  }
  expect(found.size).toBe(2);
});

it('awards a profitable year once, only when debt free',()=>{
  const S=game();
  S.months=Array.from({length:12},(_,i)=>({y:1971,m:i+1,income:100,expense:50,net:50}));
  S.company.debt=100;
  achMonthly(S);
  expect(S.fun!.ach.independent).toBeUndefined();
  S.company.debt=0;
  achMonthly(S);
  achMonthly(S);
  expect(S.news.filter(n=>n.p.id==='independent')).toHaveLength(1);
});
