// Design tab, part 2: estimated chip — KPIs, cost breakdown, warnings and errors.
import { HEAT } from '../../data/economy';
import { segName, } from '../../i18n/names';
import { t } from '../../i18n/t';
import { getLang } from '../../i18n/lang';
import { frontierName } from '../../data/frontier';
import { derivLimit, fmtFreq, fmtMoney, fmtNum, fmtPct, fmtPerf, gameYear, gameYf, toNominal } from '../../sim';
import { Card, Kpi, Kpis } from '../chrome/Kit';
import { CostBreakdown } from '../tabs/CostBreakdown';
import { DesignRadarSvg } from './DesignRadarSvg';
import type { DesignCtx } from './context';

export function DesignEstimate({ c }: { c: DesignCtx }) {
  const { S, e, fr, frChip, relChip, relYf, sug, pk, mem, parent } = c;
  return (
      <Card title={t('estimated')}>
        <Kpis>
          <Kpi label={t('transistors')} value={fmtNum(e.transistors)} />
          <Kpi
            label={t('performance')}
            value={
              <>
                {fmtPerf(e.perf)} <small className="text-muted text-[11px]">({((e.perf / fr) * 100).toFixed(0)}%)</small>
                <small className="block text-muted text-[10px] font-normal">{t('perfHint', { y: frChip.y, name: frontierName(frChip, getLang()), top: fmtPerf(frChip.mips) })}</small>
                <small className={'block text-[10px] font-normal ' + (e.perf / relChip.mips < 0.5 ? 'text-warn' : 'text-muted')}>
                  {t('perfRelease', { y: Math.floor(relYf), p: ((e.perf / relChip.mips) * 100).toFixed(0), name: frontierName(relChip, getLang()) })}
                </small>
              </>
            }
          />
          <Kpi label={t('ipc')} value={e.ipc.toFixed(2)} />
          <Kpi label={t('power')} value={e.power.toFixed(e.power < 10 ? 2 : 1) + ' W'} />
          <Kpi label={t('heat')} value={<span data-testid="design-heat">{e.temp.toFixed(0) + ' °C'}</span>} tone={e.temp >= HEAT.l3 ? 'neg' : e.temp >= HEAT.l1 ? 'warn' : undefined} />
          <Kpi label={t('yield')} value={fmtPct(e.yield)} tone={e.yield < 0.4 ? 'neg' : undefined} />
          <Kpi label={t('unitCost') + ' ($ 2026)'} value={fmtMoney(e.unitCost)} />
          <Kpi label={t('c_full')} value={fmtMoney(e.fullUnitCost)} />
          <Kpi label={t('rdCost') + ' ($ 2026)'} value={fmtMoney(e.rdCost)} />
          <Kpi
            label={t('rdTime')}
            value={
              <>
                {e.rdDays} {t('days')} <small className="text-muted text-[11px]">≈ {(e.rdDays / 365).toFixed(1)} {t('yearsShort')}</small>
                {e.derivative ? <small className="block text-good text-[10px] font-normal" data-testid="design-deriv-badge">{t(e.minorRev ? 'revBadge' : 'derivBadge')}</small> : null}
              </>
            }
          />
          <Kpi label={t('segment')} value={segName(e.segment)} />
          <Kpi
            label={t('sugPrice')}
            value={
              <>
                <span data-testid="design-sug-price">{fmtMoney(sug)}</span>{' '}
                <small className="text-muted text-[11px]">
                  {t('nominalHint', { v: fmtMoney(toNominal(sug, gameYf(S))), y: gameYear(S) })}
                </small>
                {(e.coolingCost || 0) > 0 ? (
                  <small className="block text-muted text-[10px] font-normal">
                    {t('c_coolSys', { c: fmtMoney(e.coolingCost || 0), tot: fmtMoney(sug + (e.coolingCost || 0)) })}
                  </small>
                ) : null}
              </>
            }
          />
        </Kpis>
        <CostBreakdown e={e} sug={sug} yf={gameYf(S)} year={gameYear(S)} />
        <DesignRadarSvg c={c} />
        <p className="text-muted text-[11px]">{t('usd2026Note')}</p>
        <ul className="list-none p-0">
          {e.warns.map((k) => (
            <li key={k} className={k === 'heat3' || k === 'lowYield' ? 'text-bad' : 'text-warn'}>
              ⚠ {t('w_' + k, { f: fmtFreq(e.fmax), y: fmtPct(e.yield), p: pk.maxPow, m: mem?.name || '', n: mem?.cores || 1, l: (e.memLag || 0).toFixed(1) })}
            </li>
          ))}
          {e.errors.map((k) => (
            <li key={k} className="text-bad">
              ⛔ {t('e_' + k, { n: parent ? fmtNum(derivLimit(parent)) : '' })}
            </li>
          ))}
        </ul>
      </Card>
  );
}
