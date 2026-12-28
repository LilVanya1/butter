import { expect, it } from 'vitest';
import { defaultSpec, dispatch, newGame, planDesign, researchInfo, step } from '../../src/sim';
import { expandFab } from '../../src/sim/factory/actions';
import { quoteExpansion } from '../../src/sim/factory/estimate';
import { startResearch } from '../../src/sim/research/actions';
import { previewCash } from '../../src/ui/chrome/CashPreview';

const start = () => newGame({ seed: 8919, dynamicMarket: true, difficulty: 'normal' });

it('projects design instalments without paying twice or creating a live project',()=>{
  const S=start();
  const spec=defaultSpec(S);
  const estimate=planDesign(S,spec);
  const preview=previewCash(S,{kind:'design',spec,estimate});
  expect(S.projects).toHaveLength(0);
  expect(preview.plan.now).toBe(S.company.cash);
  expect(dispatch(S,{t:'design',spec}).ok).toBe(true);
  step(S,30);
  expect(preview.plan.cash30).toBeCloseTo(S.company.cash,2);
  step(S,60);
  expect(preview.plan.cash90).toBeCloseTo(S.company.cash,2);
});
function research(S: ReturnType<typeof start>) {
  const quote = researchInfo(S, 'node', '6um').quote;
  return previewCash(S, { kind: 'tech', cat: 'node', id: '6um', quote });
}

it('pays for the line immediately and then charges actual upkeep, even with no sales history', () => {
  const S = start();
  const q = quoteExpansion(S, 2);
  const { base, plan, history } = previewCash(S, { kind: 'fab', n: q.n, total: q.total });
  expect(history).toBe(false);
  expect(base.now).toBe(S.company.cash);
  expect(plan.now).toBe(q.cashAfter);
  expect(expandFab(S, 2).ok).toBe(true);
  step(S, 30);
  expect(plan.cash30).toBeCloseTo(S.company.cash, 2);
  step(S, 60);
  expect(plan.cash90).toBeCloseTo(S.company.cash, 2);
});

it('matches a month of automatic hiring and research without prepaying the quote', () => {
  const S = start();
  const { base, plan } = research(S);
  expect(plan.now).toBe(S.company.cash);
  expect(plan.cash30).toBeLessThan(base.cash30);
  expect(startResearch(S, 'node', '6um').ok).toBe(true);
  step(S, 30);
  expect(plan.cash30).toBeCloseTo(S.company.cash, 2);
});

it('does not re-charge existing payroll or spend materials when there are no engineers', () => {
  const S = start();
  Object.assign(S.rnd!, { staff: 0, target: 0, auto: false });
  const { base, plan } = research(S);
  expect(plan.stalled).toBe(true);
  expect(plan.cash90).toBe(base.cash90);
});

it('replaces the partner retainer with line upkeep when returning to in-house production', () => {
  const S = start();
  S.fab.lines = 0;
  Object.assign(S.foundry!, { bizModel: 'fabless', quotaLines: 5 });
  const q = quoteExpansion(S, 1);
  const withBooking = previewCash(S, { kind: 'fab', n: q.n, total: q.total });
  S.foundry!.quotaLines = 0;
  const spot = previewCash(S, { kind: 'fab', n: q.n, total: q.total });
  expect(withBooking.base.cash30).toBeLessThan(spot.base.cash30);
  expect(withBooking.plan).toEqual(spot.plan);
});

it('reports a cash shortfall before the first full month and distinguishes unaffordable purchases', () => {
  const S = start();
  const q = quoteExpansion(S, 2);
  const action = { kind: 'fab' as const, n: q.n, total: q.total };
  S.company.cash = q.total + 1;
  const { base, plan } = previewCash(S, action);
  expect(plan.deficit).toBe(1);
  expect(base.deficit).toBeNull();
  S.company.cash = q.total - 1;
  expect(previewCash(S, action).plan.deficit).toBe(0);
});

it('does not repeat last month’s expansion or mutate a live save on completion', () => {
  const S = start();
  S._ledger = [];
  step(S, 31);
  const before = research(S);
  S.months[0].detail!.expense.expansion = 1e9;
  expect(research(S)).toEqual(before);
  startResearch(S, 'node', '6um');
  S.researching[0].progress = S.researching[0].days - .01;
  S.rnd!.queue.push({ cat: 'node', id: '3um' });
  const live = structuredClone(S);
  const q = quoteExpansion(S, 1);
  const preview = () => previewCash(S, { kind: 'fab', n: q.n, total: q.total });
  const first = preview();
  expect(S).toEqual(live);
  S.researching[0].risk = 3;
  expect(preview()).toEqual(first);
});
