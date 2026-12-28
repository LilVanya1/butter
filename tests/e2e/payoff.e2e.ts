import { newGame, serialize, step, dispatch } from '../../src/sim';
import { type Bridge, expect, openSave, test } from './guard';

test('settle the full refinanced balance including fractional charges', async ({page}) => {
  const S = newGame({seed: 8919});
  dispatch(S,{t:'loan',v:100000});
  dispatch(S,{t:'refinance'});
  step(S,2);
  expect(Number.isInteger(S.company.debt)).toBe(false);
  await openSave(page,serialize(S));
  const id = (k:string)=>page.getByTestId(k);
  const balance = ()=>page.evaluate(()=>{
    const s = (window as unknown as {__ctTest:Bridge}).__ctTest.state();
    return {cash:s.company.cash,debt:s.company.debt,commands:s.log.length};
  });
  await id('tab-finance').click();
  const before = await balance();
  await id('payoff').click();
  await id('confirm-no').click();
  expect(await balance()).toEqual(before);
  await id('payoff').click();
  await id('confirm-yes').click();
  await expect(id('payoff')).toHaveCount(0);
  expect(await balance()).toEqual({cash:before.cash-before.debt,debt:0,commands:before.commands+1});
  S.company.cash = 1;
  await openSave(page,serialize(S));
  await id('tab-finance').click();
  await expect(id('payoff')).toBeDisabled();
});
