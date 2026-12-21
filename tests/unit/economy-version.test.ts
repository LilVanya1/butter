import { expect, it } from 'vitest';
import { newGame, replay, step, serialize, deserialize } from '../../src/sim';

it.each([1, 2] as const)('preserves economy %i on reload and replay', (economy) => {
  const S = newGame({ seed: 33, economy });
  expect(S.setup?.economy).toBe(economy === 2 ? 2 : undefined);
  step(S, 40);
  const loaded = deserialize(serialize(S));
  step(loaded, 40);
  const rebuilt = replay(loaded.setup!, loaded.log!, loaded.day);
  expect(JSON.parse(serialize(rebuilt)).state).toEqual(JSON.parse(serialize(loaded)).state);
});
