// Long-horizon persistence check. Real commands, a fresh serialization at each decade and one replay.
import assert from 'node:assert/strict';
import { deserialize, dispatch, gameYear, newGame, replay, serialize, step } from '../src/sim/index.ts';
import { makeBot } from './bot.ts';
import type { GameState } from '../src/types/state.ts';

const seed = Number(process.argv[2] ?? 1000);
const S = newGame({difficulty:'normal',seed,histRivals:true,dynamicMarket:true,name:'Bench',founder:'Bench'});
const act = makeBot(S,'rusher');
const state = (s:GameState)=>JSON.parse(serialize(s)).state;
const checks = new Set([1971,1980,1990,2000,2010,2020,2030]);
while (true) {
  const year=gameYear(S);
  if (checks.delete(year)) {
    const restored=deserialize(serialize(S));
    const control=structuredClone(S);
    const days=S.gameOver ? 0 : 35;
    if (!days) {
      assert(dispatch(restored,{t:'endless'}).ok);
      assert(dispatch(control,{t:'endless'}).ok);
    }
    step(restored,days || 5);
    step(control,days || 5);
    const a=state(control), b=state(deserialize(serialize(restored)));
    for (const key of new Set([...Object.keys(a),...Object.keys(b)])) assert.deepEqual(b[key],a[key],year+' '+key);
    console.log(year,'load, advance, reload OK',S.products.length,'models');
  }
  if (S.gameOver) break;
  if (S.day%30===1) act();
  step(S,1);
}
assert.equal(checks.size,0,'Campaign ended before the last checkpoint');
assert.deepEqual(state(replay(S.setup!,S.log!,S.day)),state(S));
console.log('Full replay OK',S.log!.length,'commands');
