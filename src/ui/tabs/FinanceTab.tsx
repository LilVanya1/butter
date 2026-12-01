import { useState } from 'react';
import { t } from '../../i18n/t';
import { companyName } from '../../i18n/names';
import { fmtMoney, fmtNum, interestRate, loanLimit, rivalActive, score, valuation, yearFrac } from '../../sim';
import { dispatch } from '../game/engine';
import type { GameState } from '../../types/state';
import { DonutChart, LineChart } from '../charts/Charts';
import { Card, Kpi, Kpis } from '../chrome/Kit';
import { colorOf } from '../color';
import { fail, useShell } from '../game/store';

export function FinanceTab() {
  const { sh, bump } = useShell('month');
  const S = sh.S!;
  const c = S.company;
  const last = S.months[S.months.length - 1] || { income: 0, expense: 0, net: 0 };
  const rate = interestRate(S);
  const cats = Object.keys(S.month.expense);
  const [amt, setAmt] = useState(1000000);
  return (
    <>
      <Card title={t('finOverview')}>
        <div className="flex gap-1 mb-2">
          {(['year', 'five', 'all'] as const).map((k) => (
            <button
              key={k}
              className={'btn ' + (sh.chartRange === k ? 'primary' : '')}
              onClick={() => {
                sh.chartRange = k;
                bump();
              }}
            >
              {t(k === 'year' ? 'lastYear' : k === 'five' ? 'last5' : 'all')}
            </button>
          ))}
        </div>
        <Kpis>
          <Kpi label={t('cash')} value={fmtMoney(c.cash)} tone={c.cash < 0 ? 'neg' : undefined} />
          <Kpi label={t('debt')} value={fmtMoney(c.debt)} />
          <Kpi label={t('loanLimit')} value={fmtMoney(Math.max(0, loanLimit(S) - c.debt))} />
          <Kpi label={t('monthIncome')} value={fmtMoney(last.income)} />
          <Kpi label={t('monthExpense')} value={fmtMoney(last.expense)} />
          <Kpi label={t('monthlyNet')} value={fmtMoney(last.net)} tone={last.net < 0 ? 'neg' : 'pos'} />
        </Kpis>
      </Card>
      <Card title={t('bankLoan')}>
        <div className="flex gap-2 items-center flex-wrap">
          <span className="text-muted">{t('amount')}</span>
          <input type="number" min={0} step={100000} className="field w-[140px]" value={amt} onChange={(e) => setAmt(+e.target.value)} />
          <button className="btn primary" onClick={() => fail(sh, dispatch(S, { t: 'loan', v: amt }), bump)}>
            {t('takeLoan')}
          </button>
          <button className="btn" onClick={() => fail(sh, dispatch(S, { t: 'repay', v: amt }), bump)}>
            {t('repay')}
          </button>
          <span className="text-muted text-[11px]">
            {t('dailyInterest', { r: (rate * 100).toFixed(3), y: ((Math.pow(1 + rate, 365) - 1) * 100).toFixed(1) })}
          </span>
        </div>
      </Card>
      <Card title={t('pnl')}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs whitespace-nowrap">
            <thead>
              <tr>
                <th className="text-left text-muted">{t('month')}</th>
                <th className="text-left text-muted">{t('income')}</th>
                {cats.map((k) => (
                  <th key={k} className="text-left text-muted">
                    {t('x_' + k)}
                  </th>
                ))}
                <th className="text-left text-muted">{t('net')}</th>
              </tr>
            </thead>
            <tbody>
              {S.months
                .slice(-12)
                .reverse()
                .map((m, i) => (
                  <tr key={i}>
                    <td>
                      {m.y}/{m.m}
                    </td>
                    <td className="text-good">{fmtMoney(m.income)}</td>
                    {cats.map((k) => (
                      <td key={k}>{m.detail?.expense[k] ? fmtMoney(m.detail.expense[k]) : '—'}</td>
                    ))}
                    <td className={m.net < 0 ? 'text-bad' : 'text-good'}>{fmtMoney(m.net)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title={t('cumStats')}>
        <Kpis>
          <Kpi label={t('cpusDeveloped')} value={S.stats.cpusDeveloped} />
          <Kpi label={t('cpusSold')} value={fmtNum(S.stats.cpusSold)} />
          <Kpi label={t('totalRevenue')} value={fmtMoney(S.stats.totalRevenue)} />
          <Kpi label={t('peakCash')} value={fmtMoney(S.stats.peakCash)} />
          <Kpi label={t('valuation')} value={fmtMoney(valuation(S))} />
          <Kpi label={t('score')} value={fmtNum(score(S))} />
        </Kpis>
      </Card>
      <Card title={t('charts')}>
        <Charts S={S} range={sh.chartRange} />
      </Card>
    </>
  );
}

function Charts({ S, range }: { S: GameState; range: 'year' | 'five' | 'all' }) {
  const from = range === 'year' ? S.day - 365 : range === 'five' ? S.day - 365 * 5 : -1;
  const H = S.history.filter((h) => h.day >= from);
  const fx = (x: number) => String(Math.floor(x));
  const one = (key: 'cash' | 'val' | 'rev' | 'score', color: string) => (
    <div key={key} className="bg-bg2 border border-line rounded-lg p-2">
      <h4 className="text-muted text-xs">{t('ch_' + key)}</h4>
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
        <h4 className="text-muted text-xs">{t('ch_valShare')}</h4>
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
        <h4 className="text-muted text-xs">{t('ch_valShareHist')}</h4>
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
