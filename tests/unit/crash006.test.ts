import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { defaultSpec, deserialize, dispatch, newGame, replay, serialize, step } from '../../src/sim';
import { LAST_DAY } from '../../src/sim/calendar';
import { MAX_CHIP_PRICE } from '../../src/sim/products/limits';
import type { Command } from '../../src/types/commands';
import type { GameState } from '../../src/types/state';

const bad = [0, -1, 1e-9, 1e308, NaN, Infinity, -Infinity];
const ids = [...bad, 1.5, '', ' ', 'Delta', 'delta', '<&>', 'x'.repeat(500)] as number[];

function snapshot(S: GameState) {
  return JSON.stringify(S, (key, value) => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw Error('Nonfinite ' + key);
    return value;
  });
}

function reject(S: GameState, c: Command) {
  const before = snapshot(S);
  const r = dispatch(S, c);
  expect(r.ok, JSON.stringify(c)).toBe(false);
  expect(snapshot(S) === before).toBe(true);
  return r.reason;
}

function accept(S: GameState, c: Command) {
  expect(dispatch(S, c).ok, JSON.stringify(c)).toBe(true);
  snapshot(S);
}

function fixture() {
  const S = newGame({difficulty:'easy', seed:11, histRivals:false, name:'Lab', founder:'Dev'});
  accept(S, {t:'series.create', name:'North'});
  const seriesId = S.series!.find(s => s.name === 'North')!.id;
  accept(S, {t:'design', spec:{...defaultSpec(S), seriesId, name:'North 1'}});
  step(S,400);
  const p = S.products[0];
  const grade = {t:'grade', pid:p.id, freq:p.spec.freq/2, price:20} as const;
  const plan = {t:'roadmap', seriesId, name:'Delta', date:S.day+2} as const;
  return {S, seriesId, p, grade, plan};
}

it('bounds all three price commands and validates schedule dates before changing plans', () => {
  const {S,p,grade} = fixture();
  const day = S.day+1;
  accept(S,{t:'price',pid:p.id,v:0.01});
  accept(S,{t:'schedule',pid:p.id,day,price:MAX_CHIP_PRICE});
  for (const price of [...bad,0.009,MAX_CHIP_PRICE+0.01]) {
    reject(S,{t:'price',pid:p.id,v:price});
    reject(S,{t:'schedule',pid:p.id,day,price});
    reject(S,{...grade,price});
  }
  for (const date of [...ids,S.day-1,S.day,day+0.5,LAST_DAY+1,1e6])
    reject(S,{t:'schedule',pid:p.id,day:date});
  reject(S,{t:'schedule',pid:p.id,day,remove:true});
  expect(p.price).toBe(0.01);
  step(S,1);
  expect(p.price).toBe(MAX_CHIP_PRICE);
  step(S,90);
  snapshot(S);
});

it('rounds grades before deduplication and preserves slots after rejected inputs', () => {
  const {S,p,grade} = fixture();
  const min = Math.max(0.1,p.spec.freq/4);
  for (const freq of [...bad,min-1e-8,p.spec.freq-1e-9,p.spec.freq,p.spec.freq+1])
    reject(S,{...grade,freq});
  accept(S,{...grade,freq:min,price:MAX_CHIP_PRICE});
  reject(S,{...grade,freq:min+1e-9});
  accept(S,grade);
  accept(S,{...grade,freq:p.spec.freq*.75});
  expect(S.products).toHaveLength(4);
});

it('rejects invalid targets and refuses both explicit and inherited archived series', () => {
  const {S,p,seriesId,grade,plan} = fixture();
  const spec = defaultSpec(S);
  for (const id of ids) {
    reject(S,{t:'price',pid:id,v:12});
    reject(S,{...grade,pid:id});
    reject(S,{t:'schedule',pid:id,day:S.day+1});
    reject(S,{t:'delete',pid:id});
    reject(S,{t:'cancel',pid:id});
    reject(S,{t:'product.moveSeries',id,seriesId});
    reject(S,{t:'series.archive',id,archived:true});
    reject(S,{t:'design',spec:{...spec,seriesId:id}});
    reject(S,{t:'product.moveSeries',id:p.id,seriesId:id});
    reject(S,{...plan,seriesId:id});
    reject(S,{t:'roadmap.remove',id});
  }
  reject(S,{t:'design',spec:{...spec,name:'x'.repeat(500)}});
  accept(S,{t:'series.archive',id:seriesId,archived:true});
  reject(S,{t:'design',spec:{...spec,seriesId}});
  reject(S,{t:'design',spec:{...spec,base:p.id}});
  reject(S,plan);
  accept(S,{t:'product.moveSeries',id:p.id,seriesId:null});
  reject(S,{t:'product.moveSeries',id:p.id,seriesId});
  accept(S,{t:'series.archive',id:seriesId,archived:false});
  accept(S,{t:'product.moveSeries',id:p.id,seriesId});
});

it('removes only the selected overdue milestone and reopens a cancelled project', () => {
  const {S,plan,seriesId,p} = fixture();
  for (const date of [...ids,S.day-1,S.day,S.day+1.5,LAST_DAY+1,1e6]) reject(S,{...plan,date});
  for (const targetMhz of bad) reject(S,{...plan,targetMhz});
  for (const name of ['', '   ', 'x'.repeat(500)]) reject(S,{...plan,name});
  reject(S,{...plan,note:'x'.repeat(500)});
  reject(S,{...plan,node:'<invalid>'});
  accept(S,plan);
  reject(S,{...plan,name:' delta '});
  accept(S,{...plan,name:'A&B <2>',date:LAST_DAY});
  step(S,5);
  const id = S.seriesPlan![0].id;
  accept(S,{t:'roadmap.remove',id});
  reject(S,{t:'roadmap.remove',id});
  expect(S.seriesPlan!.map(x=>x.name)).toEqual(['A&B <2>']);
  accept(S,{t:'design',spec:{...p.spec,base:p.id,seriesId,name:'A&B <2>'}});
  expect(S.seriesPlan![0].done).toBe(true);
  accept(S,{t:'disc',pid:p.id});
  expect(reject(S,{t:'delete',pid:p.id})).toBe('deleteProjectFirst');
  accept(S,{t:'cancel',pid:S.projects[0].id});
  expect(S.seriesPlan![0].projectId).toBeUndefined();
  expect(S.seriesPlan![0].done).toBeFalsy();
});

it('protects even discontinued grades and replays the complete mixed command chain byte for byte', () => {
  const {S,p,grade,seriesId,plan} = fixture();
  accept(S,plan);
  accept(S,grade);
  accept(S,{t:'schedule',pid:p.id,day:S.day+1,price:10});
  reject(S,{t:'price',pid:p.id,v:Infinity});
  step(S,5);
  accept(S,{t:'series.archive',id:seriesId,archived:true});
  reject(S,{t:'product.moveSeries',id:p.id,seriesId});
  accept(S,{t:'roadmap.remove',id:S.seriesPlan![0].id});
  const pid = S.products[1].id;
  accept(S,{t:'disc',pid:p.id});
  expect(reject(S,{t:'delete',pid:p.id})).toBe('deleteGradesFirst');
  accept(S,{t:'disc',pid});
  expect(reject(S,{t:'delete',pid:p.id})).toBe('deleteGradesFirst');
  expect(snapshot(replay(S.setup!,S.log!,S.day)) === snapshot(S)).toBe(true);
  accept(S,{t:'delete',pid});
  accept(S,{t:'delete',pid:p.id});
  step(S,65);
  expect(snapshot(replay(S.setup!,S.log!,S.day)) === snapshot(S)).toBe(true);
});

it('preserves legacy design normalization and replays its non-finite numeric inputs', () => {
  for (const freq of bad) {
    const {S} = fixture();
    accept(S,{t:'design',spec:{...defaultSpec(S),freq,cores:0.2,name:'  '}});
    expect(S.projects[0].spec.freq).toBeGreaterThanOrEqual(0.01);
    expect(S.projects[0].spec.freq).toBeLessThanOrEqual(1e5);
    expect(S.projects[0].spec.cores).toBe(1);
    expect(snapshot(replay(S.setup!,S.log!,S.day)) === snapshot(S)).toBe(true);
  }
});

it('protects a recalled chip still bound to a live contract', () => {
  const S = deserialize(readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json',import.meta.url),'utf8'));
  const c = S.contracts!.active.find(x=>x.status==='active' && x.productId!==undefined)!;
  const p = S.products.find(x=>x.id===c.productId)!;
  p.status = 'recalled';
  expect(reject(S,{t:'delete',pid:p.id})).toBe('deleteActive');
});

it('repairs previously accepted extreme prices before the next sale', () => {
  const {S,p} = fixture();
  p.price = 1e308;
  p.pricePlan = [{day:S.day+1,price:1e308},{day:S.day+5,price:15}];
  const loaded = deserialize(serialize(S));
  expect(loaded.products[0].price).toBe(MAX_CHIP_PRICE);
  expect(loaded.products[0].pricePlan).toEqual([{day:S.day+5,price:15}]);
  step(loaded,65);
  snapshot(loaded);
  expect(loaded.products[0].price).toBe(15);
});

it('runs every legacy fixture and a synthetic format 2 through 65 days, rejecting future formats', () => {
  const dir = new URL('../fixtures/',import.meta.url);
  const saves = readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(readFileSync(new URL(f,dir),'utf8')));
  saves.push({...saves.find(s=>s.format===3),format:2});
  for (const save of saves) {
    const S = deserialize(save);
    const start = S.day;
    step(S,65);
    expect(S.day).toBe(start+65);
    snapshot(S);
    const current = JSON.parse(serialize(S));
    expect(current.format).toBe(7);
    for (const format of [8,99]) expect(()=>deserialize({...current,format})).toThrow('newer format');
  }
});
