import { ProfitBridge } from '../chrome/Returns';
import { Relief } from './Relief';
import { fmtNum } from '../display';
import { useState } from 'react';
import { t } from '../../i18n/t';
import { companyName } from '../../i18n/names';
import { fmtMoney, fmtPct, interestRate, loanLimit, rivalActive, score, valuation, yearFrac } from '../../sim';
import { dispatch } from '../game/engine';
import type { GameState, MonthRecord } from '../../types/state';
import { DonutChart, LineChart } from '../charts/Charts';
import { Card, Empty, Kpi, Kpis, Seg, Stack } from '../chrome/Kit';
import { colorOf } from '../color';
import { ask, fail, pushToast, useShell } from '../game/store';

function expenses(m: MonthRecord) {
  return m.detail?.expense ?? m.expenseTotals ?? { unclassified: m.expense };
}

export function FinanceTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const c = S.company;
  const last = S.months[S.months.length - 1] || { income: 0, expense: 0, net: 0 };
  const rate = interestRate(S);
  const [amt, setAmt] = useState(1000000);
  const repay = (v: number) => {
    const r = dispatch(S, { t: 'repay', v });
    if (r.ok) pushToast(sh, t('loanRepaid', { d: fmtMoney(c.debt) }), 'good');
    else if (c.debt <= 0) pushToast(sh, t('loanNoDebt'), 'warn');
    fail(sh, r, bump);
  };
  const period = S.months.slice(sh.chartRange === 'year' ? -12 : sh.chartRange === 'five' ? -60 : 0);
  const recent = period.slice(-12).reverse();
  const exp: Record<string, number> = period.length ? {} : { ...S.month.expense };
  for (const m of period) {
    for (const [key, value] of Object.entries(expenses(m))) exp[key] = (exp[key] || 0) + value;
  }
  const expTot = Object.values(exp).reduce((a, b) => a + b, 0) || 1;
  const topExp = Object.keys(exp).filter((k) => exp[k] > 0).sort((a, b) => exp[b] - exp[a]);
  return (
    <>
      <Card
        title={t('finOverview')}
        right={
          <Seg
            value={sh.chartRange}
            onChange={(k) => { sh.chartRange = k; bump(); }}
            options={[['year', t('lastYear')], ['five', t('last5')], ['all', t('all')]]}
          />
        }
      >
        <Kpis min={150}>
          <Kpi label={t('cash')} value={fmtMoney(c.cash)} tone={c.cash < 0 ? 'neg' : undefined} sub={`${t('peakCash')} ${fmtMoney(S.stats.peakCash)}`} />
          <Kpi label={t('debt')} value={fmtMoney(c.debt)} tone={c.debt > 0 ? 'warn' : 'muted'} sub={<span data-testid="credit-limit" className="block whitespace-normal leading-tight">{t('loanLimit')} <span className="whitespace-nowrap">{fmtMoney(Math.max(0, loanLimit(S) - c.debt))}</span></span>} />
          <Kpi label={t('monthIncome')} value={fmtMoney(last.income)} tone="pos" />
          <Kpi label={t('monthExpense')} value={fmtMoney(last.expense)} tone="neg" />
          <Kpi label={t('monthlyNet')} value={(last.net < 0 ? '▼ ' : '▲ ') + fmtMoney(Math.abs(last.net))} tone={last.net < 0 ? 'neg' : 'pos'} sub={last.income > 0 ? `${t('margin')} ${fmtPct(last.net / last.income)}` : undefined} />
          <Kpi label={t('totalRevenue')} value={fmtMoney(S.stats.totalRevenue)} sub={`${t('cpusSold')} ${fmtNum(S.stats.cpusSold)}`} />
        </Kpis>
        <ProfitBridge months={S.months} />
        <div className="flex gap-2 items-center flex-wrap mt-2 pt-2.5 border-t border-line/70">
          <b className="text-[13px] mr-1">{t('bankLoan')}</b>
          <input type="number" data-testid="loan-amount" aria-label={t('bankLoan')} min={0} step={100000} className="field w-[140px] num" value={amt} onChange={(e) => setAmt(+e.target.value)} />
          <button
            className="btn primary"
            data-testid="btn-loan"
            onClick={() => {
              // T-28 (audit 058 #17): every press answers — taken, over the limit (with the room left), or nothing to take
              const room = Math.max(0, Math.floor(loanLimit(S) - c.debt));
              if (amt <= 0) { pushToast(sh, t('loanZero'), 'warn'); bump(); return; }
              if (amt > room) { pushToast(sh, t('loanOverRoom', { room: fmtMoney(room) }), 'bad'); bump(); return; }
              const r = dispatch(S, { t: 'loan', v: amt });
              if (r.ok) pushToast(sh, t('loanTaken', { v: fmtMoney(amt), d: fmtMoney(c.debt) }), 'good');
              fail(sh, r, bump);
            }}
          >
            {t('takeLoan')}
          </button>
          <button
            className="btn"
            data-testid="btn-loan-max"
            data-tip={t('loanMaxTip')}
            onClick={() => { setAmt(Math.max(0, Math.floor(loanLimit(S) - c.debt))); bump(); }}
          >
            {t('loanMax')}
          </button>
          <button
            className="btn"
            data-testid="btn-repay"
            onClick={() => repay(amt)}
          >
            {t('repay')}
          </button>
          {c.debt > 0 && <button className="btn" data-testid="payoff" disabled={c.cash < c.debt}
            onClick={() => ask(sh, t('payoffConfirm', { debt: fmtMoney(c.debt), cash: fmtMoney(c.cash - c.debt) }),
              // repayLoan accepts whole dollars and caps the payment at the exact outstanding debt.
              () => repay(Math.ceil(c.debt)), bump)}>
            {t('payoff')}
          </button>}
          <span className="chip border-line text-muted num" data-tip={t('dailyInterest', { r: (rate * 100).toFixed(3), y: ((Math.pow(1 + rate, 365) - 1) * 100).toFixed(1) })}>
            APR {((Math.pow(1 + rate, 365) - 1) * 100).toFixed(1)}%
          </span>
        </div>
        <Relief />
      </Card>
      <div className="grid xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-3">
        <Card title={t('pnl')} className="mb-0">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('month')}</th>
                <th className="text-right!">{t('income')}</th>
                <th className="text-right!">{t('monthExpense')}</th>
                <th className="text-right!">{t('net')}</th>
                <th className="w-[38%]">{t('fin_struct')}</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((m, i) => {
                const ex = expenses(m);
                return (
                  <tr key={i}>
                    <td className="num text-muted">{m.y}/{String(m.m).padStart(2, '0')}</td>
                    <td className="num text-right text-good">{fmtMoney(m.income)}</td>
                    <td className="num text-right text-ink2">{fmtMoney(m.expense)}</td>
                    <td className={'num text-right ' + (m.net < 0 ? 'text-bad' : 'text-good')}>{m.net < 0 ? '▼' : '▲'} {fmtMoney(Math.abs(m.net))}</td>
                    <td data-testid="expense-mix">
                      <Stack parts={Object.keys(ex).map((k) => ({ v: ex[k] || 0, color: catColor(k), label: t('x_' + k) + ' ' + fmtMoney(ex[k] || 0) }))} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!recent.length ? <Empty>{t('noData')}</Empty> : null}
        </Card>
        <Card title={t('fin_struct')} right={<span className="text-xs text-muted">{t(sh.chartRange === 'year' ? 'lastYear' : sh.chartRange === 'five' ? 'last5' : 'all')}</span>} className="mb-0">
          <div data-testid="expense-totals" className="flex flex-col gap-1">
            {topExp.map((k) => (
              <div key={k} className="grid grid-cols-[minmax(0,1fr)_90px_44px] gap-2 items-center text-[12px]">
                <span className="flex items-center gap-1.5"><i className="shrink-0 w-2 h-2 rounded-sm inline-block" style={{ background: catColor(k) }} />{t('x_' + k)}</span>
                <span className="num text-right">{fmtMoney(exp[k])}</span>
                <span className="num text-right text-muted">{fmtPct(exp[k] / expTot)}</span>
              </div>
            ))}
            {!topExp.length ? <Empty>{t('noData')}</Empty> : null}
          </div>
        </Card>
      </div>
      <Card title={t('charts')} className="mt-3" right={<span className="num text-[11px] text-muted">{t('cpusDeveloped')}: {S.stats.cpusDeveloped} · {t('score')}: {fmtNum(score(S))} · {t('valuation')}: {fmtMoney(valuation(S))}</span>}>
        <Charts S={S} range={sh.chartRange} />
      </Card>
    </>
  );
}

const CAT_COLORS = ['#4ea1ff', '#a78bfa', '#22c3a6', '#f5b942', '#ff8a65', '#3ddc84', '#ff5d5d', '#9fe6ff', '#c2cedf', '#e879f9', '#facc15', '#60a5fa', '#34d399', '#fb7185'];
const catIdx: Record<string, number> = {};
function catColor(k: string) {
  if (catIdx[k] === undefined) catIdx[k] = Object.keys(catIdx).length;
  return CAT_COLORS[catIdx[k] % CAT_COLORS.length];
}

function Charts({ S, range }: { S: GameState; range: 'year' | 'five' | 'all' }) {
  const from = range === 'year' ? S.day - 365 : range === 'five' ? S.day - 365 * 5 : -1;
  const H = S.history.filter((h) => h.day >= from);
  const fx = (x: number) => String(Math.floor(x));
  const one = (key: 'cash' | 'val' | 'rev' | 'score', color: string) => (
    <div key={key} className="bg-bg2 border border-line rounded-lg p-2">
      <h4 className="caps m-0 mb-1">{t('ch_' + key)}</h4>
      <LineChart
        series={[{ label: '', color, fill: true, data: H.map((h) => [yearFrac(h.day), h[key]] as [number, number]) }]}
        fmtY={key === 'score' ? fmtNum : fmtMoney}
        fmtX={fx}
        empty={t('noData')}
        tall
      />
    </div>
  );
  const last = S.history[S.history.length - 1];
  const ids = ['you', ...S.rivals.filter(rivalActive).map((r) => r.id)];
  return (
    <div className="grid md:grid-cols-2 gap-2">
      {one('cash', '#3ddc84')}
      {one('val', '#4ea1ff')}
      {one('rev', '#f5b942')}
      {one('score', '#c084fc')}
      <div className="bg-bg2 border border-line rounded-lg p-2">
        <h4 className="caps m-0 mb-1">{t('ch_valShare')}</h4>
        <DonutChart
          items={ids.map((id) => ({
            label: id === 'you' ? t('you') : companyName(S, id),
            color: colorOf(S, id),
            value: last ? last.share[id] || 0 : 0,
          }))}
          empty={t('noData')}
        />
      </div>
      <div className="bg-bg2 border border-line rounded-lg p-2">
        <h4 className="caps m-0 mb-1">{t('ch_valShareHist')}</h4>
        <LineChart
          tall
          yMin={0}
          empty={t('noData')}
          fmtX={fx}
          fmtY={(v) => v.toFixed(0) + '%'}
          series={ids.map((id) => ({
            label: id === 'you' ? t('you') : companyName(S, id).split(' ')[0],
            color: colorOf(S, id),
            data: H.map((h) => [yearFrac(h.day), (h.share[id] || 0) * 100] as [number, number]),
          }))}
        />
      </div>
    </div>
  );
}
