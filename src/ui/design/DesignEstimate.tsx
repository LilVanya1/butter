import { fmtNum } from '../display';
// Design tab, right column (sticky): launch button, key KPIs, issues, radar and a collapsible cost breakdown.
import { HEAT } from '../../data/economy';
import { segName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { getLang } from '../../i18n/lang';
import { frontierName } from '../../data/frontier';
import { derivLimit, fmtFreq, fmtMoney, fmtPct, fmtPerf, gameYear, gameYf, smartDraft, specFitsReq, toNominal } from '../../sim';
import { Badge, Card, Kpi } from '../chrome/Kit';
import { Icon } from '../chrome/Icons';
import { CostBreakdown } from '../tabs/CostBreakdown';
import { DesignRadarSvg } from './DesignRadarSvg';
import { launch, syncDraftName } from './draft';
import type { DesignCtx } from './context';

export function DesignEstimate({ c }: { c: DesignCtx }) {
  const { S, sh, bump, d, e, fr, frChip, relChip, relYf, sug, pk, mem, parent } = c;
  const rel = e.perf / relChip.mips;
  const perfTip =
    t('perfHint', { y: frChip.y, name: frontierName(frChip, getLang()), top: fmtPerf(frChip.mips) }) +
    '\n' +
    t('perfRelease', { y: Math.floor(relYf), p: (rel * 100).toFixed(0), name: frontierName(relChip, getLang()) });
  // Early 10 µm designs normally yield about 36%. Keep the estimate and production model intact.
  const typicalEarlyYield = gameYear(S) === 1971 && e.yield >= 0.30;
  const warnings = e.warns.filter(k => k !== 'lowYield' || !typicalEarlyYield);
  const issues = warnings.length + e.errors.length;
  return (
    <Card
      title={t('d_resultTitle')}
      tip={t('usd2026Note')}
      className="mb-0"
      right={<Badge tone="blue">{segName(e.segment)}</Badge>}
    >
      <button
        className="btn primary big w-full mb-2.5"
        data-testid="design-start"
        data-tip={t('designTip')}
        disabled={e.errors.length > 0}
        onClick={() => launch(sh, S, d, bump)}
      >
        <Icon name="play" size={14} /> {t('startDesign')}
      </button>
      <button
        className="btn w-full mb-2.5"
        data-testid="design-smart"
        data-tip={t('d_smartTip')}
        onClick={() => {
          const req = sh.tenderReq?.req;
          const next = smartDraft(S, req).spec;
          next.seriesId = d.seriesId;
          next.brand = d.brand;
          if (!sh.draftAutoName && d.name) next.name = d.name;
          else syncDraftName(sh, S, next, true);
          sh.draft = next;
          bump();
        }}
      >
        {t('d_smart')}
      </button>
      {sh.tenderReq ? <TenderReqPanel c={c} /> : null}
      <div className="grid grid-cols-2 gap-1.5">
        <Kpi label={t('performance')} value={fmtPerf(e.perf)} tip={perfTip} tone={rel < 0.5 ? 'warn' : undefined} sub={`${((e.perf / fr) * 100).toFixed(0)}% · ${t('perfShortRel', { p: (rel * 100).toFixed(0) })}`} />
        <Kpi label={t('sugPrice')} value={<span data-testid="design-sug-price">{fmtMoney(sug)}</span>} tip={t('nominalHint', { v: fmtMoney(toNominal(sug, gameYf(S))), y: gameYear(S) })} sub={(e.coolingCost || 0) > 0 ? t('c_coolSys', { c: fmtMoney(e.coolingCost || 0), tot: fmtMoney(sug + (e.coolingCost || 0)) }) : `IPC ${e.ipc.toFixed(2)}`} />
        <Kpi label={t('power')} value={e.power.toFixed(e.power < 10 ? 2 : 1) + ' W'} tone={e.power > pk.maxPow ? 'neg' : undefined} sub={`≤ ${pk.maxPow} W · ${fmtNum(e.transistors)} tr.`} />
        <Kpi label={t('heat')} value={<span data-testid="design-heat">{e.temp.toFixed(0) + ' °C'}</span>} tone={e.temp >= HEAT.l3 ? 'neg' : e.temp >= HEAT.l1 ? 'warn' : 'pos'} sub={`≤ ${HEAT.l1} °C`} />
        <Kpi label={t('yield')} value={<span data-testid="design-yield">{fmtPct(e.yield)}</span>} tone={!typicalEarlyYield && e.yield < 0.4 ? 'neg' : undefined} sub={`${t('unitCost')} ${fmtMoney(e.unitCost)}`} />
        <Kpi label={t('c_full')} value={fmtMoney(e.fullUnitCost)} />
        <Kpi label={t('rdCost')} value={fmtMoney(e.rdCost)} />
        <Kpi
          label={t('rdTime')}
          value={`${c.duration} ${t('days')}`}
          sub={
            e.derivative ? (
              <span className="text-good" data-testid="design-deriv-badge">{t(e.minorRev ? 'revBadge' : 'derivBadge')}</span>
            ) : (
              `≈ ${(c.duration / 365).toFixed(1)} ${t('yearsShort')}`
            )
          }
        />
      </div>
      {issues ? (
        <ul className="list-none p-0 m-0 mt-2.5 flex flex-col gap-1" data-testid="design-issues">
          {e.errors.map((k) => (
            <li key={k} className="flex gap-1.5 items-start text-[12px] text-bad bg-bad-tint/60 border-l-[3px] border-bad rounded px-2 py-1">
              <Icon name="alert" size={13} className="mt-0.5" /> {t('e_' + k, { n: parent ? fmtNum(derivLimit(parent)) : '' })}
            </li>
          ))}
          {warnings.map((k) => (
            <li key={k} className={'flex gap-1.5 items-start text-[12px] border-l-[3px] rounded px-2 py-1 ' + (k === 'heat3' || k === 'lowYield' ? 'text-bad bg-bad-tint/60 border-bad' : 'text-warn bg-warn-tint/50 border-warn')}>
              <Icon name="alert" size={13} className="mt-0.5" />
              {t('w_' + k, { f: fmtFreq(e.fmax), y: fmtPct(e.yield), p: pk.maxPow, m: mem?.name || '', n: mem?.cores || 1, l: (e.memLag || 0).toFixed(1) })}
            </li>
          ))}
        </ul>
      ) : null}
      <DesignRadarSvg c={c} />
      <details className="mt-1 text-[12px]">
        <summary className="cursor-pointer text-accent/90 hover:text-accent">{t('d_costDetails')}</summary>
        <CostBreakdown e={e} sug={sug} yf={gameYf(S)} year={gameYear(S)} />
      </details>
    </Card>
  );
}

/** T-28 (audit 058 #17): «Спроектировать под ТЗ» keeps the tender's requirements next to the draft, each with ✓/✗. */
function TenderReqPanel({ c }: { c: DesignCtx }) {
  const { sh, bump, d, e } = c;
  const tr = sh.tenderReq!;
  const r = tr.req;
  const fits = specFitsReq(d, e, r);
  const row = (ok: boolean, label: string) => <li className={ok ? 'text-good' : 'text-bad'}>{ok ? '✓' : '✗'} {label}</li>;
  return (
    <div className={'rounded-[10px] border px-2.5 py-2 mb-2.5 text-[12px] ' + (fits.ok ? 'border-good/50' : 'border-bad/50')} data-testid="design-tender-req">
      <div className="flex justify-between items-center gap-2">
        <b className="truncate">{t('d_tenderReq', { t: tr.title })}</b>
        <button className="btn sm" aria-label={t('close')} onClick={() => { sh.tenderReq = null; bump(); }}>×</button>
      </div>
      <ul className="list-none p-0 m-0 mt-1 flex flex-col gap-0.5 num">
        {row(e.perf >= r.minPerf, `${t('performance')} ≥ ${fmtPerf(r.minPerf)} (${fmtPerf(e.perf)})`)}
        {row(e.power <= r.maxPower, `${t('power')} ≤ ${r.maxPower} W (${e.power.toFixed(1)} W)`)}
        {row(e.temp <= r.maxTemp, `${t('heat')} ≤ ${r.maxTemp} °C (${e.temp.toFixed(0)} °C)`)}
        {row(e.unitCost <= r.maxPrice, t('d_reqCost', { c: fmtMoney(e.unitCost), p: fmtMoney(r.maxPrice) }))}
        {r.needFpu ? row(!!d.fpu, 'FPU') : null}
        {r.needIgpu ? row(!!d.igpu, 'iGPU') : null}
        {r.minCores ? row(d.cores >= r.minCores, `${t('cores')} ≥ ${r.minCores}`) : null}
        {r.isa ? row(!fits.reasons.includes('reqIsa'), t('d_reqIsa')) : null}
        {fits.reasons.includes('reqPkg') ? row(false, t('e_reqPkg')) : null}
      </ul>
    </div>
  );
}
