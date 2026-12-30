import { expect, it } from 'vitest';
import { defaultSpec, deserialize, dispatch, interestRate, newGame, replay, serialize, step } from '../../src/sim';
import { respond } from '../../src/sim/rivals/strategy';
import { settleRivalCosts } from '../../src/sim/rivals/month';
import { creditValue, loanLimit, marketValue, valuation } from '../../src/sim/economy/books';
import { rivalValuation } from '../../src/sim/rivals/cost';
import { TAX_RATE } from '../../src/data/economy';
import { spawnProcTender } from '../../src/sim/contracts/spawn';
import { achMonthly } from '../../src/sim/achievements';
import { checkState } from '../deep/invariants';

function game(seed=73, dynamicMarket=true) {
  return newGame({seed,dynamicMarket,histRivals:false,difficulty:'easy'});
}

it('charges rival development and tax only on growth above the previous net cash peak',()=>{
  const r = game().rivals[0];
  const initial = r.cash;
  expect(r.retainedPeak).toBe(initial);
  r.debt = 1e6;
  r.cash += r.debt;
  settleRivalCosts(r,1e6);
  expect(r.cash).toBe(initial + 1e6);
  r.cash -= 2e5;
  settleRivalCosts(r,1e6);
  expect(r.cash).toBe(initial + 8e5);
  r.cash += 7e5;
  settleRivalCosts(r,1e6);
  const net = initial + (5e5 - 18e4) * (1 - TAX_RATE);
  expect(r.cash).toBeCloseTo(net + 1e6);
  expect(r.retainedPeak).toBeCloseTo(net);
  r.cash -= r.debt;
  r.debt = 0;
  r.cash += 100;
  settleRivalCosts(r,1e6);
  expect(r.cash).toBeCloseTo(net + 50 * (1 - TAX_RATE));
  expect(r.profit12?.reduce((a,b)=>a+b,0)).toBeCloseTo(r.cash - initial);
});

it('uses the same operating result and net assets to value either company, independently of credit',()=>{
  const S=game();
  S.fab.lines=0;
  S.researched.node={};
  S.company.cash=300e6;
  S.company.debt=20e6;
  S.months=[{y:1971,m:1,income:80e6,expense:70e6,net:10e6}];
  const r={...S.rivals[0],cash:S.company.cash,debt:S.company.debt,brand:S.company.brand,
    rev12:[80e6],profit12:[10e6]};
  expect(valuation(S)).toBe(rivalValuation(S,r));
  const credit=loanLimit(S);
  const market=valuation(S);
  expect(marketValue(280e6,80e6,0,r.brand)).toBeLessThan(market);
  expect(marketValue(280e6,80e6,-10e6,r.brand)).toBeLessThan(marketValue(280e6,80e6,0,r.brand));
  expect(marketValue(300e6,80e6,10e6,r.brand)-market).toBeCloseTo(5e6);
  delete S.setup!.rivalCosts;
  expect(valuation(S)).toBe(creditValue(S));
  expect(loanLimit(S)).toBe(credit);
});

it('drops the oldest month from rival earnings and counts losses',()=>{
  const r=game().rivals[0];
  r.cash-=100;
  settleRivalCosts(r,0);
  for (let i=0;i<11;i++) settleRivalCosts(r,0);
  expect(r.profit12).toHaveLength(12);
  expect(r.profit12![0]).toBe(-100);
  settleRivalCosts(r,0);
  expect(r.profit12).toEqual(Array(12).fill(0));
});

it.each([false,true])('preserves rival accounting across reload and replay (costs %s)',rivalCosts=>{
  const S = newGame({seed:24757, dynamicMarket:true, histRivals:true, rivalCosts});
  expect(!!S.setup?.rivalCosts).toBe(rivalCosts);
  step(S,395);
  const loaded = deserialize(serialize(S));
  step(loaded,60);
  const rebuilt = replay(loaded.setup!,loaded.log!,loaded.day);
  expect(JSON.parse(serialize(rebuilt)).state).toEqual(JSON.parse(serialize(loaded)).state);
  expect(rebuilt.rivals.some(r=>r.retainedPeak !== undefined)).toBe(rivalCosts);
});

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
