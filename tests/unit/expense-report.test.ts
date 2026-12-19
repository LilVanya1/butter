import { expect, it } from 'vitest';
import { credit, spend } from '../../src/sim/economy/spend';
import { deserialize, serialize } from '../../src/sim/save/codec';
import { step } from '../../src/sim/tick/day';
import { newGame } from '../../src/sim/tick/new-game';

it('keeps 60 days of payments across a save without treating debt repayment as an expense', () => {
  const S = newGame({ seed: 17 });
  spend(S, 'design', 5000);
  step(S, 1);
  credit(S, 'loan', 900);
  credit(S, 'repay', -100);
  spend(S, 'marketing', 10);
  spend(S, 'marketing', 20);
  expect(S.month.expense.repay).toBeUndefined();
  const loaded = deserialize(serialize(S));
  step(loaded, 59);
  expect(loaded.outflows).toHaveLength(60);
  expect(loaded.outflows?.[0]).toMatchObject({ day: 1, amounts: { repay: 100, marketing: 30 } });
  expect(loaded.outflows?.[0].amounts.loan).toBeUndefined();
  step(loaded, 1);
  expect(loaded.outflows?.[0].day).toBe(2);
});

it('preserves actual monthly categories after detailed financial records expire', () => {
  const S = newGame({ seed: 17 });
  spend(S, 'contract_penalty', 1234);
  step(S, 800);
  expect(S.months[0].detail).toBeUndefined();
  const first = deserialize(serialize(S)).months[0];
  expect(first.expenseTotals?.contract_penalty).toBe(1234);
  const sum = Object.values(first.expenseTotals!).reduce((a,b) => a+b, 0);
  expect(Math.abs(sum - first.expense)).toBeLessThan(first.expense * 0.00001);
});
