import { t } from '../../i18n/t';
import { dateOf } from '../../sim/calendar';
import { fmtMoney } from '../../sim/format';
import { overheadDay } from '../../sim/economy/books';
import { serviceDebt } from '../../sim/finance/actions';
import { plantOpex } from '../../sim/factory/refit';
import { quoteFoundry } from '../../sim/foundry/actions';
import { researchDay } from '../../sim/research/actions';
import type { TechQuote } from '../../sim/research/model';
import { designSpeed } from '../../sim/tick/progress';
import { newMonth } from '../../sim/tick/month';
import type { GameState } from '../../types/state';
import type { TechCat } from '../../types/ids';
import type { DesignEval, DesignSpec } from '../../types/design';

type Decision = { kind: 'fab'; n: number; total: number }
  | { kind: 'design'; spec: DesignSpec; estimate: DesignEval }
  | { kind: 'tech'; cat: TechCat; id: string; quote: TechQuote };

// The last closed month's trading margin excludes capital purchases, funding,
// payroll and one-off charges. Reprice the ongoing commitments separately.
function dailyTrade(S: GameState) {
  const last = S.months.at(-1);
  if (!last) return 0;
  const costs = last.detail?.expense ?? last.expenseTotals;
  const variable = ['wafers', 'holding', 'royalty', 'contract_qual']
    .reduce((sum, key) => sum + (costs?.[key] ?? 0), 0);
  const days = new Date(Date.UTC(last.y, last.m, 0)).getUTCDate();
  return (last.income - variable) / days;
}

function scenario(S: GameState, trade: number, decision?: Decision) {
  // Isolate every write by researchDay, including completion, achievements,
  // staffing and the cash ledger. Do not copy the product or market history.
  const plan: GameState = {
    ...S, company: { ...S.company }, stats: { ...S.stats }, projects: S.projects.map(p => ({ ...p })),
    rnd: S.rnd && { ...S.rnd, queue: [], done: { ...S.rnd.done } },
    researched: structuredClone(S.researched),
    researching: S.researching.map(j => ({ ...j, risk: j.delayed ? j.risk : 1 })),
    months: S.months.slice(-12), month: newMonth(), fun: undefined,
    news: [], _events: [], _ledger: undefined, outflows: [],
  };
  if (decision?.kind === 'tech') {
    const { cat, id, quote: q } = decision;
    plan.researching.push({ cat, id, progress: 0, days: q.days, nominal: q.nominal, mat: q.mat, risk: 1 });
  }
  if (decision?.kind === 'design') {
    const {spec,estimate:est}=decision;
    plan.projects.push({id:S.nextId,name:spec.name ?? '',brand:spec.brand ?? '',spec,est,
      progress:0,days:est.rdDays,invest:1,spent:0,baseDaily:est.rdCost/est.rdDays,started:S.day});
  }
  const buying = decision?.kind === 'fab';
  const lines = S.fab.lines + (buying ? decision.n : 0);
  const external = !buying && S.foundry?.bizModel === 'fabless';
  const fee = external ? quoteFoundry(S, S.foundry?.quotaLines ?? 0).monthly / 30 : 0;
  const c = plan.company;
  if (buying) c.cash -= decision.total;
  const now = c.cash;
  let deficit = now < 0 ? 0 : null;
  let cash30 = now, opening = now;
  const fixed = overheadDay(S) + fee;
  const selected = decision?.kind === 'tech' ? plan.researching.at(-1) : undefined;
  for (let d = 1; d <= 90; d++) {
    plan.day++;
    c.cash -= c.rdBudget / 30;
    researchDay(plan);
    for (const p of plan.projects) {
      c.cash -= p.baseDaily * (p.waiting ? .2 : p.invest);
      p.progress += designSpeed(plan, p.invest, p.started);
      if (p.progress >= p.days) p.waiting = !plan.researched.node[p.spec.node];
    }
    plan.projects = plan.projects.filter(p => p.waiting || p.progress < p.days);
    c.cash += trade - fixed - (external ? 0 : plantOpex(plan,lines));
    serviceDebt(plan);
    if (c.cash < 0 && deficit === null) deficit = d;
    if (d === 30) cash30 = c.cash;
    // Auto-hiring reads the last period's net and payroll. Never count the
    // initial investment as a recurring loss.
    if (d % 30 === 0 && d < 90) {
      const net = c.cash - opening;
      const { y, m } = dateOf(plan.day);
      const income = S.months.at(-1)?.income ?? 0;
      plan.months.push({ y, m, income, expense: income - net, net, detail: plan.month });
      plan.month = newMonth();
      opening = c.cash;
    }
  }
  return { now, cash30, cash90: c.cash, deficit, stalled: selected?.progress === 0 };
}

export function previewCash(S: GameState, decision: Decision) {
  const trade = dailyTrade(S);
  const gap = decision.kind === 'tech' ? decision.quote.total - S.company.cash : 0;
  return { base: scenario(S, trade), plan: scenario(S, trade, decision), history: S.months.length > 0, gap };
}

type Preview = ReturnType<typeof previewCash>;

export function cashWarning({ plan, gap }: Preview) {
  if (plan.deficit === 0) return t('cfShort', { n: fmtMoney(-plan.now) });
  if (plan.deficit !== null) return t('cfNegative', { n: plan.deficit });
  if (plan.stalled) return t('cfNoStaff');
  return gap > 0 ? t('cfGap', { n: fmtMoney(gap) }) : '';
}

export function CashPreview({ value, compact }: { value: Preview; compact?: boolean }) {
  const { base, plan, history } = value;
  const warning = cashWarning(value);
  const tip = t(history ? 'cfBasis' : 'cfNoMonth') + ' ' + t('cfScope');
  const table = <table className="w-full text-right num text-xs">
    <thead className="text-muted"><tr>
      <th className="text-left">{t('cfCash')}</th>
      <th>{t('cfBase')}</th>
      <th>{t(compact ? 'cfPurchase' : 'cfCompare')}</th>
    </tr></thead>
    <tbody>{([30, 90] as const).map(days => {
      const field = days === 30 ? 'cash30' : 'cash90';
      return <tr key={days}>
        <td className="text-left">{t('fabDuration', { n: days })}</td>
        <td className="text-muted">{fmtMoney(base[field])}</td>
        <td className={plan[field] < 0 ? 'text-bad' : 'text-ink'}><b>{fmtMoney(plan[field])}</b></td>
      </tr>;
    })}</tbody>
  </table>;
  const alert = warning && <div className="mt-1 text-warn font-semibold">{warning}</div>;
  if (compact) return <div data-testid="cash-preview" className="ml-auto max-w-full">
    <details>
      <summary className={'cursor-pointer ' + (warning ? 'text-warn' : 'text-accent')}>
        {t('cfBalance')} · {fmtMoney(plan.cash30)} / {fmtMoney(plan.cash90)}
      </summary>
      <div className="mt-1 max-w-[360px]">{table}<div className="mt-1">{tip}</div></div>
    </details>
    {alert}
  </div>;
  return <div data-testid="cash-preview" className="mt-2 border-t border-line pt-2 text-xs">
    {table}
    {alert}
    <details className="mt-1 text-muted">
      <summary className="cursor-pointer text-accent">{t('cfOngoing')} · {t('cfHow')}</summary>
      {tip}
    </details>
  </div>;
}
