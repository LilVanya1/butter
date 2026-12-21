import { useState } from 'react';
import { fmtDate } from '../display';
import { FoundryOrder } from './FoundryOrder';
import { t } from '../../i18n/t';
import {
  BIZ_MODEL_FROM, quoteSale, quoteSpinoff, capacity, gameYf, effectiveFoundryLines, fmtMoney, fmtNum, fmtPct,
  initFoundry, isFoundryShortage, lineCost, lineOpex, waferSize,
} from '../../sim';
import type { BizModel } from '../../types/platform';
import { Bar, Card, Kpi, Kpis, Tip } from '../chrome/Kit';
import { Icon } from '../chrome/Icons';
import { dispatch } from '../game/engine';
import { ask, fail, pushToast, useShell } from '../game/store';

export function FactoryTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const fd = initFoundry(S);
  const lc = lineCost(S);
  const [add, setAdd] = useState(2);
  const [sell, setSell] = useState(1);
  const [lease, setLease] = useState(fd.leasedOutLines || 0);
  const isFabless = fd.bizModel === 'fabless';
  const effLines = effectiveFoundryLines(S);
  const yf = gameYf(S);
  const switchTo = (m: BizModel) => {
    const r = dispatch(S, { t: 'bizModel', mode: m });
    if (r.ok) pushToast(sh, t('bizDone_' + m), 'good');
    fail(sh, r, bump);
  };
  const shortage = isFoundryShortage(S);
  const wsa = fd.wsaUntilDay !== undefined && S.day < fd.wsaUntilDay;
  const spin = quoteSpinoff(S);
  const sale = quoteSale(S, sell);
  const confirmSpin = () => ask(sh, t('spinDetails', {
    n: spin.n, cash: fmtMoney(spin.proceeds), q: spin.quota, fee: fmtMoney(spin.monthly),
    partner: spin.partner.nameEn.split(' ')[0], date: fmtDate(spin.until),
  }), () => fail(sh, dispatch(S, { t: 'sellAllFabs' }), bump), bump);

  return (
    <>
      <Card title={t('bizModelTitle')}>
        <div className="grid grid-cols-3 gap-2 mb-2">
          {(['idm', 'fabless', 'foundry'] as BizModel[]).map((m) => (
            <button
              key={m}
              type="button"
              data-testid={'biz-' + m}
              data-tip={t('biz_' + m)}
              className={'rounded-[10px] border px-3 py-2 text-left cursor-pointer transition-colors ' + (fd.bizModel === m ? 'border-accent bg-accent-tint' : 'border-line bg-bg2 hover:border-line2')}
              disabled={yf < BIZ_MODEL_FROM[m]}
              onClick={() => {
                if (m === 'fabless' && S.fab.lines > 0) {
                  confirmSpin();
                } else {
                  switchTo(m);
                }
              }}
            >
              <span className="flex items-center gap-2 font-semibold">
                <Icon name={m === 'fabless' ? 'design' : m === 'foundry' ? 'layers' : 'factory'} size={16} className={fd.bizModel === m ? 'text-accent' : 'text-muted'} />
                {m === 'idm' ? 'IDM' : m === 'fabless' ? 'Fabless' : 'Foundry'}
                {fd.bizModel === m ? <Icon name="check" size={14} className="text-accent ml-auto" /> : null}
              </span>
              <span className="block text-[11px] text-muted truncate">{yf < BIZ_MODEL_FROM[m] ? t('biz_from', { y: BIZ_MODEL_FROM[m] }) : t('bizS_' + m)}</span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted my-1" data-testid="biz-now">{t('bizNow_' + fd.bizModel, { n: fd.leasedOutLines, m: S.fab.lines })}</p>
        {S.fab.lines > 0 && yf >= BIZ_MODEL_FROM.fabless ? (
          <div className="flex gap-2 items-center flex-wrap my-1">
            <button
              type="button"
              className="btn text-xs"
              data-testid="btn-spinoff-fabs"
              onClick={confirmSpin}
            >
              {t('spinoffBtn', { cash: fmtMoney(spin.proceeds) })}
            </button>
            <Tip text={t('spinoffHint')} />
          </div>
        ) : null}
        {wsa && isFabless ? <p className="text-good text-xs">{t('wsaActive')} · {fmtDate(fd.wsaUntilDay!)}</p> : null}
        {shortage && isFabless && !wsa ? <p className="text-warn text-xs">{t('shortageWarn')}</p> : null}
        {isFabless ? (
          <FoundryOrder key={fd.foundryPartner + ':' + fd.quotaLines} />
        ) : S.fab.lines >= 2 ? (
          <div className="flex gap-2 items-center flex-wrap mt-2 text-xs">
            <span className="text-muted">{t('leaseLinesLbl')}</span>
            <input
              type="number"
              min={0}
              max={Math.max(0, S.fab.lines - 1)}
              aria-label={t('leaseLinesLbl')}
              className="field w-16"
              value={lease}
              onChange={(e) => setLease(+e.target.value)}
            />
            <button
              type="button"
              className="btn text-xs"
              data-testid="btn-lease-lines"
              onClick={() => fail(sh, dispatch(S, { t: 'leaseLines', n: lease }), bump)}
            >
              {t('applyLease')}
            </button>
          </div>
        ) : null}
      </Card>

      <Card title={t('waferFab')}>
        <Kpis min={170}>
          <Kpi label={t('prodLines')} value={+effLines.toFixed(2)} />
          <Kpi label={t('monthlyCap')} value={fmtNum(capacity(S)) + ' ' + t('wafersMo')} />
          <Kpi label={t('waferSize')} value={waferSize(S) + ' mm'} tip={t('waferNote')} />
          <Kpi label={t('dailyOpex')} value={fmtMoney(isFabless ? 0 : S.fab.lines * lineOpex(S))} />
          <Kpi
            label={t('utilization')}
            value={fmtPct((S.fab.used || 0) / Math.max(1, effLines))}
            sub={<Bar frac={(S.fab.used || 0) / Math.max(1, effLines)} tone="green" />}
          />
          <Kpi label={t('inventoryValue')} value={fmtMoney(S.inventoryValue || 0)} />
        </Kpis>
        <div className="grid md:grid-cols-2 gap-2 mt-2">
        <div className="rounded-[10px] border border-line bg-bg2 px-3 py-2 flex gap-2 items-center flex-wrap">
          <b className="text-[13px] w-full">{t('expand')}</b>
          <span className="text-muted">{t('newLines')}</span>
          <input type="number" aria-label={t('expand')} min={1} className="field w-16" value={add} onChange={(e) => setAdd(+e.target.value)} />{' '}
          <span className="text-muted">{t('costLbl')}: {fmtMoney(lc * Math.max(0, add | 0))}</span>{' '}
          <button className="btn primary ml-auto" onClick={() => fail(sh, dispatch(S, { t: 'expand', n: add }), bump)}>{t('expand')}</button>
        </div>
        <div className="rounded-[10px] border border-line bg-bg2 px-3 py-2 flex gap-2 items-center flex-wrap">
          <b className="text-[13px] w-full">{t('sellLines')}</b>
          <span className="text-muted">{t('newLines')}</span>
          <input type="number" aria-label={t('sellLines')} min={1} max={Math.max(1, S.fab.lines)} className="field w-16" value={sell} onChange={(e) => setSell(+e.target.value)} />{' '}
          <span className="text-muted">{t('recoup')}: {fmtMoney(sale.proceeds)}</span>{' '}
          <button
            type="button"
            className="btn ml-auto"
            data-testid="btn-sell-lines"
            disabled={!sale.n}
            onClick={() => fail(sh, dispatch(S, { t: 'sell', n: sell }), bump)}
          >
            {t('sell')}
          </button>
          {sale.last && yf >= BIZ_MODEL_FROM.fabless && (
            <div className="w-full text-xs space-y-1">
              <b className="text-warn">{t('sellLastToFabless')}</b>
              <div>{t('directSale', { cash: fmtMoney(sale.proceeds), q: sale.quota, fee: fmtMoney(sale.monthly) })}</div>
              <button type="button" className="btn text-xs" onClick={confirmSpin}>
                {t('spinSale', { cash: fmtMoney(spin.proceeds), q: spin.quota, fee: fmtMoney(spin.monthly) })}
              </button>
            </div>
          )}
        </div>
        </div>
      </Card>

      <Card title={t('ipTitle')}>
        <label className="flex gap-2 items-center text-xs">
          <input
            type="checkbox"
            data-testid="toggle-ip-licensing"
            checked={!!fd.ipPublished}
            onChange={(e) => fail(sh, dispatch(S, { t: 'publishIp', on: e.target.checked }), bump)}
          />
          {t('ipToggle')}
        </label>
        <p className="num text-muted text-[11px] mt-1 mb-0">{t('ipStats', { n: fd.ipDeals || 0, v: fmtMoney(fd.ipRevenueTotal || 0) })}</p>
      </Card>

      <Card title={t('allocation')}>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                {[t('product'), t('lines'), '', t('stock'), t('salesDay'), t('yield'), t('dpw')].map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {S.products
                .filter((p) => p.status === 'sale')
                .map((p) => (
                  <tr key={p.id}>
                    <td className="font-medium">{p.name}</td>
                    <td className="num">{p.lines ? p.lines : t('auto') + ' · ' + (p.prodLines || 0).toFixed(1)}</td>
                    <td className="w-[22%]"><div className="flex"><Bar frac={(p.prodLines || 0) / Math.max(1, S.fab.used || 1)} /></div></td>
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
