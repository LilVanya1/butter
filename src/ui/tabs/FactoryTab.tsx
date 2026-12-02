import { useState } from 'react';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import {
  FOUNDRY_PARTNERS, capacity, effectiveFoundryLines, fmtMoney, fmtNum, fmtPct,
  initFoundry, isFoundryShortage, lineCost, lineOpex, waferSize,
} from '../../sim';
import type { BizModel, FoundryPartnerId } from '../../types/platform';
import { Card, Kpi, Kpis } from '../chrome/Kit';
import { dispatch } from '../game/engine';
import { ask, fail, useShell } from '../game/store';

export function FactoryTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const fd = initFoundry(S);
  const lc = lineCost(S);
  const [add, setAdd] = useState(2);
  const [sell, setSell] = useState(1);
  const [quota, setQuota] = useState(Math.max(4, fd.quotaLines || 6));
  const [lease, setLease] = useState(fd.leasedOutLines || 0);
  const isFabless = fd.bizModel === 'fabless';
  const effLines = effectiveFoundryLines(S);
  const shortage = isFoundryShortage(S);
  const wsa = fd.wsaUntilDay !== undefined && S.day < fd.wsaUntilDay;
  const quotaDelta = Math.max(0, Math.round(quota) - fd.quotaLines);
  const quotaDeposit = Math.round(lc * 0.025 * quotaDelta);
  const sellClamped = Math.min(Math.max(0, sell | 0), S.fab.lines);

  return (
    <>
      <Card title={t('bizModelTitle')}>
        <div className="flex gap-1.5 flex-wrap items-center mb-2">
          {(['idm', 'fabless', 'foundry'] as BizModel[]).map((m) => (
            <button
              key={m}
              type="button"
              data-testid={'biz-' + m}
              className={'btn text-xs ' + (fd.bizModel === m ? 'primary' : '')}
              onClick={() => {
                if (m === 'fabless' && S.fab.lines > 0) {
                  const cash = fmtMoney(Math.round(lc * S.fab.lines * 0.65));
                  ask(sh, t('confirmSpinoffToFabless', { n: S.fab.lines, cash }), () => fail(sh, dispatch(S, { t: 'sellAllFabs' }), bump), bump);
                } else {
                  fail(sh, dispatch(S, { t: 'bizModel', mode: m }), bump);
                }
              }}
            >
              {t('biz_' + m)}
            </button>
          ))}
        </div>
        {S.fab.lines > 0 ? (
          <div className="flex gap-2 items-center flex-wrap my-1">
            <button
              type="button"
              className="btn text-xs"
              data-testid="btn-spinoff-fabs"
              onClick={() => fail(sh, dispatch(S, { t: 'sellAllFabs' }), bump)}
            >
              {t('spinoffBtn', { cash: fmtMoney(Math.round(lc * S.fab.lines * 0.65)) })}
            </button>
            <span className="text-muted text-[11px]">{t('spinoffHint')}</span>
          </div>
        ) : null}
        {wsa ? <p className="text-good text-[11px]">✓ {t('wsaActive')}</p> : null}
        {shortage ? <p className="text-warn text-[11px]">⚠ {t('shortageWarn')}</p> : null}
        {isFabless ? (
          <div className="flex gap-2 items-center flex-wrap mt-2 text-xs">
            <span className="text-muted">{t('foundryPartner')}</span>
            <select
              className="field"
              data-testid="foundry-partner"
              value={fd.foundryPartner}
              onChange={(e) => fail(sh, dispatch(S, { t: 'foundryPartner', partner: e.target.value as FoundryPartnerId }), bump)}
            >
              {FOUNDRY_PARTNERS.map((p) => (
                <option key={p.id} value={p.id}>{getLang() === 'ru' ? p.name : p.nameEn}</option>
              ))}
            </select>
            <span className="text-muted">{t('foundryQuota')}</span>
            <input type="number" min={0} max={400} className="field w-16" value={quota} onChange={(e) => setQuota(+e.target.value)} />
            <button
              type="button"
              className="btn primary text-xs"
              data-testid="btn-order-foundry"
              onClick={() => fail(sh, dispatch(S, { t: 'orderFoundry', n: quota }), bump)}
            >
              {t('applyQuota', { cost: fmtMoney(quotaDeposit) })}
            </button>
          </div>
        ) : S.fab.lines >= 2 ? (
          <div className="flex gap-2 items-center flex-wrap mt-2 text-xs">
            <span className="text-muted">{t('leaseLinesLbl')}</span>
            <input
              type="number"
              min={0}
              max={Math.max(0, S.fab.lines - 1)}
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
        <Kpis>
          <Kpi label={t('prodLines')} value={isFabless ? `${effLines.toFixed(0)} (foundry)` : S.fab.lines} />
          <Kpi label={t('monthlyCap')} value={fmtNum(capacity(S)) + ' ' + t('wafersMo')} />
          <Kpi label={t('waferSize')} value={waferSize(S) + ' mm'} />
          <Kpi label={t('dailyOpex')} value={fmtMoney(isFabless ? 0 : S.fab.lines * lineOpex(S))} />
          <Kpi label={t('utilization')} value={fmtPct((S.fab.used || 0) / Math.max(1, isFabless ? effLines : S.fab.lines))} />
          <Kpi label={t('inventoryValue')} value={fmtMoney(S.inventoryValue || 0)} />
        </Kpis>
        <p className="text-muted text-[11px]">{t('waferNote')}</p>
        <h3>{t('expand')}</h3>
        <div className="flex gap-2 items-center flex-wrap">
          <span className="text-muted">{t('newLines')}</span>
          <input type="number" min={1} className="field w-16" value={add} onChange={(e) => setAdd(+e.target.value)} />{' '}
          <span className="text-muted">{t('costLbl')}: {fmtMoney(lc * Math.max(0, add | 0))}</span>{' '}
          <button className="btn primary" onClick={() => fail(sh, dispatch(S, { t: 'expand', n: add }), bump)}>{t('expand')}</button>
        </div>
        <h3>{t('sellLines')}</h3>
        <div className="flex gap-2 items-center flex-wrap">
          <span className="text-muted">{t('sellLines')}</span>
          <input type="number" min={1} max={Math.max(1, S.fab.lines)} className="field w-16" value={sell} onChange={(e) => setSell(+e.target.value)} />{' '}
          <span className="text-muted">{t('recoup')}: {fmtMoney(lc * 0.35 * sellClamped)}</span>{' '}
          <button
            type="button"
            className="btn"
            data-testid="btn-sell-lines"
            disabled={S.fab.lines <= 0}
            onClick={() => fail(sh, dispatch(S, { t: 'sell', n: sell }), bump)}
          >
            {t('sell')}
          </button>
          {S.fab.lines === 1 ? <span className="text-muted text-[11px]">{t('sellLastToFabless')}</span> : null}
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
        <p className="text-muted text-[11px] mt-1">
          {t('ipStats', { n: fd.ipDeals || 0, v: fmtMoney(fd.ipRevenueTotal || 0) })}
        </p>
      </Card>

      <Card title={t('allocation')}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                {[t('product'), t('lines'), t('stock'), t('salesDay'), t('yield'), t('dpw')].map((h) => (
                  <th key={h} className="text-left text-muted font-medium py-1">{h}</th>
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
