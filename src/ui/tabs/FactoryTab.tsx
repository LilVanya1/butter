import { useState } from 'react';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import {
  BIZ_MODEL_FROM, FOUNDRY_PARTNERS, capacity, gameYf, effectiveFoundryLines, fmtMoney, fmtNum, fmtPct,
  initFoundry, isFoundryShortage, lineCost, lineOpex, waferSize,
} from '../../sim';
import type { BizModel, FoundryPartnerId } from '../../types/platform';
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
  const [quota, setQuota] = useState(Math.max(4, fd.quotaLines || 6));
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
  const quotaDelta = Math.max(0, Math.round(quota) - fd.quotaLines);
  const quotaDeposit = Math.round(lc * 0.025 * quotaDelta);
  const sellClamped = Math.min(Math.max(0, sell | 0), S.fab.lines);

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
                  const cash = fmtMoney(Math.round(lc * S.fab.lines * 0.65));
                  ask(sh, t('confirmSpinoffToFabless', { n: S.fab.lines, cash }), () => fail(sh, dispatch(S, { t: 'sellAllFabs' }), bump), bump);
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
              onClick={() => fail(sh, dispatch(S, { t: 'sellAllFabs' }), bump)}
            >
              {t('spinoffBtn', { cash: fmtMoney(Math.round(lc * S.fab.lines * 0.65)) })}
            </button>
            <Tip text={t('spinoffHint')} />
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
              {FOUNDRY_PARTNERS.filter((p) => yf >= p.from || p.id === fd.foundryPartner).map((p) => (
                <option key={p.id} value={p.id}>{getLang() === 'ru' ? p.name : p.nameEn}</option>
              ))}
            </select>
            <span className="text-muted">{t('foundryQuota')}</span>
            <input type="number" aria-label={t('foundryQuota')} min={0} max={400} className="field w-16" value={quota} onChange={(e) => setQuota(+e.target.value)} />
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
          <Kpi label={t('prodLines')} value={isFabless ? `${effLines.toFixed(0)} (foundry)` : S.fab.lines} />
          <Kpi label={t('monthlyCap')} value={fmtNum(capacity(S)) + ' ' + t('wafersMo')} />
          <Kpi label={t('waferSize')} value={waferSize(S) + ' mm'} tip={t('waferNote')} />
          <Kpi label={t('dailyOpex')} value={fmtMoney(isFabless ? 0 : S.fab.lines * lineOpex(S))} />
          <Kpi
            label={t('utilization')}
            value={fmtPct((S.fab.used || 0) / Math.max(1, isFabless ? effLines : S.fab.lines))}
            sub={<Bar frac={(S.fab.used || 0) / Math.max(1, isFabless ? effLines : S.fab.lines)} tone="green" />}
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
          <span className="text-muted">{t('recoup')}: {fmtMoney(lc * 0.35 * sellClamped)}</span>{' '}
          <button
            type="button"
            className="btn ml-auto"
            data-testid="btn-sell-lines"
            disabled={S.fab.lines <= 0}
            onClick={() => fail(sh, dispatch(S, { t: 'sell', n: sell }), bump)}
          >
            {t('sell')}
          </button>
          {S.fab.lines === 1 ? <Tip text={t('sellLastToFabless')} /> : null}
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
