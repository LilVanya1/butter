import { expect, it } from 'vitest';
import { deserialize, dispatch, interestRate, newGame, replay, serialize, step } from '../../src/sim';
import { serviceDebt } from '../../src/sim/finance/actions';

it('charges half today with a funded fee and resumes normal payments after 90 days',()=>{
  const S = newGame({seed:11});
  expect(dispatch(S,{t:'refinance'}).ok).toBe(false);
  dispatch(S,{t:'loan',v:100000});
  expect(dispatch(S,{t:'refinance'}).ok).toBe(true);
  expect(dispatch(S,{t:'refinance'}).ok).toBe(false);
  const c = S.company, cash = c.cash;
  S.day+=90;
  const due = interestRate(S)*c.debt;
  serviceDebt(S);
  expect(c.cash).toBeCloseTo(cash-due/2,5);
  expect(c.debt).toBeCloseTo(100000+due*.55,5);
  expect(S.month.expense.interest).toBeCloseTo(due*1.05,5);
  S.day++;
  const debt=c.debt;
  serviceDebt(S);
  expect(c.debt).toBe(debt);
  expect(dispatch(S,{t:'refinance'}).ok).toBe(false);
  S.day=365;
  expect(dispatch(S,{t:'refinance'}).ok).toBe(true);
});

it('preserves debt and relief dates across reload and replay',()=>{
  const S = newGame({seed:5,dynamicMarket:true});
  dispatch(S,{t:'loan',v:100000});
  dispatch(S,{t:'refinance'});
  step(S,60);
  const loaded = deserialize(serialize(S));
  step(loaded,40);
  step(S,40);
  expect(loaded.company).toEqual(S.company);
  expect(replay(S.setup!,S.log!,S.day).company).toEqual(S.company);
});
