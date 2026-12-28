import { t } from '../../i18n/t';
import { fmtMoney, lineEconomics } from '../../sim';
import type { GameState, MonthRecord, Product } from '../../types/state';
import { fmtNum } from '../display';

const signed = (n: number) => (n < 0 ? '−' : n > 0 ? '+' : '') + fmtMoney(Math.abs(n));

export function netDrivers(a: MonthRecord, b: MonthRecord) {
  const x = a.detail?.expense ?? a.expenseTotals ?? { unclassified: a.expense };
  const y = b.detail?.expense ?? b.expenseTotals ?? { unclassified: b.expense };
  const rows = [{ key: 'monthIncome', value: b.income - a.income }];
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
    rows.push({ key: 'x_' + k, value: (x[k] ?? 0) - (y[k] ?? 0) });
  }
  const rest = b.net - a.net - rows.reduce((sum, r) => sum + r.value, 0);
  if (Math.abs(rest) > .005) rows.push({key: 'netOther', value: rest});
  return rows.filter(r => Math.abs(r.value) >= .005).sort((l,r) => Math.abs(r.value) - Math.abs(l.value));
}

export function ProfitBridge({ months }: { months: MonthRecord[] }) {
  const a = months.at(-2), b = months.at(-1);
  if (!a || !b) return null;
  const rows = netDrivers(a, b);
  const max = Math.max(...rows.map(r => Math.abs(r.value)), .01);
  return <details className="text-xs mt-2" data-testid="profit-bridge">
    <summary className="text-accent cursor-pointer">{t('netChange')} · {a.m}/{a.y} → {b.m}/{b.y} · <b>{signed(b.net-a.net)}</b>
      {rows[0] && <span className="text-ink2 ml-3">{t(rows[0].key)} {signed(rows[0].value)}</span>}
    </summary>
    <p className="text-muted my-2">{t('netNote')}</p>
    {rows.map(({key, value}) => <div key={key} className="grid items-center grid-cols-[minmax(120px,1fr)_2fr_100px] max-w-2xl py-0.5">
      <span>{t(key)}</span>
      <div className="relative h-2"><i className="absolute left-1/2 border-l border-line -inset-y-1"/>
        <div className={'absolute h-full ' + (value < 0 ? 'right-1/2 bg-bad' : 'left-1/2 bg-good')} style={{width: 50*Math.abs(value)/max + '%'}}/>
      </div>
      <b className={'text-right num ' + (value < 0 ? 'text-bad' : 'text-good')}>{signed(value)}</b>
    </div>)}
  </details>;
}

export function contribution(S: GameState) {
  const { retail, contract } = lineEconomics(S);
  return [...Object.values(retail), ...Object.values(contract)].reduce((sum, s) => sum + s.lines * s.perMonth, 0);
}

export function LineReturn({ S, q }: { S: GameState; q: { n: number; upkeep30: number; total: number } }) {
  if (!q.n || S.foundry?.bizModel === 'fabless') return null;
  const after = { ...S, fab: { ...S.fab, lines: S.fab.lines + q.n } };
  const gain = contribution(after) - contribution(S) - q.upkeep30;
  return <div data-testid="line-return" className={'mt-1 cursor-help ' + (gain > 0 ? 'text-good' : 'text-warn')} data-tip={t('fabBasis')}>
    {t(gain > 0 ? 'fabPayback' : 'fabNoPay', {money: signed(gain), n: gain > 0 ? Math.ceil(q.total / gain) : 0})}
  </div>;
}

export function ModelReturn({p}: {p: Product}) {
  if (!p.rdCost || p.gradeOf !== undefined) return null;
  const left = p.rdCost - p.profit;
  const margin = p.price - p.unitCost;
  return <span data-testid="model-return" className="block cursor-help whitespace-normal" data-tip={t('rdBasis')}>
    {left <= 0 ? t('rdPaid') : margin > 0 ? t('rdPay', {n: fmtNum(Math.ceil(left/margin))}) : t('rdLoss')}
  </span>;
}
