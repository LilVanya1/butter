import { useState } from 'react';
import { t } from '../../i18n/t';
import { capacity, fmtMoney, fmtNum, fmtPct, lineCost, lineOpex, waferSize } from '../../sim';
import { dispatch } from '../game/engine';
import { Card, Kpi, Kpis } from '../chrome/Kit';
import { fail, useShell } from '../game/store';

export function FactoryTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const lc = lineCost(S);
  const [add, setAdd] = useState(2);
  const [sell, setSell] = useState(1);
  return (
    <>
      <Card title={t('waferFab')}>
        <Kpis>
          <Kpi label={t('prodLines')} value={S.fab.lines} />
          <Kpi label={t('monthlyCap')} value={fmtNum(capacity(S)) + ' ' + t('wafersMo')} />
          <Kpi label={t('waferSize')} value={waferSize(S) + ' mm'} />
          <Kpi label={t('dailyOpex')} value={fmtMoney(S.fab.lines * lineOpex(S))} />
          <Kpi label={t('utilization')} value={fmtPct((S.fab.used || 0) / S.fab.lines)} />
          <Kpi label={t('inventoryValue')} value={fmtMoney(S.inventoryValue || 0)} />
        </Kpis>
        <p className="text-muted text-[11px]">{t('waferNote')}</p>
        <h3>{t('expand')}</h3>
        <div className="flex gap-2 items-center flex-wrap">
          <span className="text-muted">{t('newLines')}</span>
          <input type="number" min={1} className="field w-16" value={add} onChange={(e) => setAdd(+e.target.value)} />{' '}
          <span className="text-muted">
            {t('costLbl')}: {fmtMoney(lc * Math.max(0, add | 0))}
          </span>{' '}
          <button className="btn primary" onClick={() => fail(sh, dispatch(S, { t: 'expand', n: add }), bump)}>
            {t('expand')}
          </button>
        </div>
        <h3>{t('sellLines')}</h3>
        <div className="flex gap-2 items-center flex-wrap">
          <span className="text-muted">{t('sellLines')}</span>
          <input type="number" min={1} className="field w-16" value={sell} onChange={(e) => setSell(+e.target.value)} />{' '}
          <span className="text-muted">
            {t('recoup')}: {fmtMoney(lc * 0.35 * Math.max(0, sell | 0))}
          </span>{' '}
          <button className="btn" onClick={() => fail(sh, dispatch(S, { t: 'sell', n: sell }), bump)}>
            {t('sell')}
          </button>
        </div>
      </Card>
      <Card title={t('allocation')}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                {[t('product'), t('lines'), t('stock'), t('salesDay'), t('yield'), t('dpw')].map((h) => (
                  <th key={h} className="text-left text-muted font-medium py-1">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {S.products
                .filter((p) => p.status === 'sale')
                .map((p) => (
                  <tr key={p.id} className="border-t border-line/40">
                    <td>{p.name}</td>
                    <td>{p.lines ? p.lines : t('auto') + ' (' + (p.prodLines || 0).toFixed(1) + ')'}</td>
                    <td>{fmtNum(p.stock)}</td>
                    <td>{fmtNum(p.avgSales)}</td>
                    <td>{fmtPct(p.yield)}</td>
                    <td>{fmtNum(p.dpw)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
