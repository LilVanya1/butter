import { expect, it } from 'vitest';
import { defaultSpec, deserialize, dispatch, effectiveFoundryLines, lineOpex, newGame, replay, serialize, step } from '../../src/sim';
import { condition, plantOpex, quoteRefit, TOOL_LIFE } from '../../src/sim/factory/refit';

function plant(){
  const S=newGame({seed:11,difficulty:'easy'});
  const node=defaultSpec(S).node;
  const n=2;
  const quote=quoteRefit(S,node,n)!;
  const cmd={t:'refit',node,n,revision:quote.revision} as const;
  return {S,cmd,quote};
}

it('blocks double spending, lease and sale conflicts while two lines are offline',()=>{
  const {S,cmd,quote}=plant();
  const cash=S.company.cash;
  const lines=S.fab.lines;
  expect(dispatch(S,cmd).ok).toBe(true);
  expect(dispatch(S,cmd).ok).toBe(false);
  expect(dispatch(S,{t:'leaseLines',n:lines-1}).ok).toBe(false);
  expect(dispatch(S,{t:'sell',n:lines-1}).ok).toBe(false);
  expect(dispatch(S,{t:'sellAllFabs'}).ok).toBe(false);
  expect(S.company.cash).toBe(cash-quote.cost);
  step(S,quote.days);
  expect(effectiveFoundryLines(S)).toBe(lines-2);
  const loaded=deserialize(serialize(S));
  step(loaded,1);
  step(S,1);
  expect(effectiveFoundryLines(S)).toBe(lines);
  expect(loaded.fab).toEqual(S.fab);
  expect(JSON.parse(serialize(replay(S.setup!,S.log!,S.day))).state).toStrictEqual(JSON.parse(serialize(S)).state);
});

it('charges normal upkeep while idle and tapers only the matching process discount',()=>{
  const {S,cmd}=plant();
  dispatch(S,{t:'design',spec:defaultSpec(S)});
  step(S,400);
  const q=quoteRefit(S,cmd.node,cmd.n)!;
  expect(dispatch(S,{...cmd,revision:q.revision}).ok).toBe(true);
  step(S,q.days+1);
  const normal=S.fab.lines * lineOpex(S);
  S.products[0].prodLines=0;
  expect(plantOpex(S)).toBe(normal);
  S.products[0].prodLines=1;
  expect(plantOpex(S)).toBeCloseTo(normal-.3*lineOpex(S),5);
  S.products[0].spec.node='different';
  expect(plantOpex(S)).toBe(normal);
  S.products[0].spec.node=cmd.node;
  S.day+=TOOL_LIFE;
  expect(condition(S)).toBe(0);
  expect(plantOpex(S)).toBe(S.fab.lines * lineOpex(S));
});

it('rejects invalid quantities, unresearched nodes and stale quotes without logging',()=>{
  const {S,cmd}=plant();
  const before=structuredClone(S);
  for(const n of [0,.5,-1,Infinity,9999]) expect(dispatch(S,{...cmd,n}).ok).toBe(false);
  expect(dispatch(S,{...cmd,node:'6um'}).ok).toBe(false);
  expect(dispatch(S,{...cmd,revision:'old'}).ok).toBe(false);
  expect(S).toEqual(before);
});
