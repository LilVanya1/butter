import { frontierName } from '../../data/frontier';
import { getLang } from '../../i18n/lang';
import { SCORING_DAY } from '../../sim/calendar';
import { t } from '../../i18n/t';
import { fmtDate, fmtMoney, fmtPerf, planDesign } from '../../sim';
import type { DesignCtx } from './context';
import { CashPreview, previewCash } from '../chrome/CashPreview';
import { FundingGap } from '../chrome/ProjectSpend';

const delta = (a: number, b: number) => b > 0 ? ((a > b ? '+' : '') + ((a / b - 1) * 100).toFixed(1) + '%') : '—';

export function LaunchReview({ c }: { c: DesignCtx }) {
  const { S, e, spec, parent, relChip, fr, release, F } = c;
  const previous = S.products.filter(p => p.gradeOf === undefined && p.status !== 'recalled').sort((a,b) => b.launch - a.launch || b.id - a.id);
  const ref = parent ?? (spec.seriesId !== undefined && previous.find(p => p.seriesId === spec.seriesId) || previous[0]);
  const now = Math.round(100 * e.perf / fr);
  const projected = Math.round(100 * e.perf / relChip.mips);
  const risk = relChip.mips > fr && projected < now;
  const sales = S.months.slice(-12).reduce((sum,m)=>sum+m.income,0);
  const outlook = e.errors.length ? undefined : previewCash(S,{kind:'design',spec,estimate:e});
  const cache = spec.l1 + spec.l2 + spec.l3 > 0 && !parent
    ? planDesign(S, { ...spec, l1: 0, l2: 0, l3: 0, layout: undefined }) : undefined;
  const variants = (['cisc', 'cisc32', 'risc'] as const).filter(isa => isa !== 'risc' || F.risc);
  return <section className="text-xs mt-2 border-t border-line pt-2" data-testid="launch-review">
    {release === null ? <span className="text-warn">{t('launchWaiting')}</span> : <>
      <div className="flex flex-wrap justify-between gap-1">
        <b>{t('launchPace', { date: fmtDate(release) })}</b>
        <span className="num">{t('launchAt', { p: projected, model: frontierName(relChip, getLang()) })}</span>
      </div>
      {release > SCORING_DAY && !S.endless ? <p className="text-warn mt-1">{t('planAfterScore')}</p> :
        risk && <p className="text-warn mt-1">{t('launchRace', { a: now, b: projected })}</p>}
    </>}
    {ref && <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 num" data-testid="generation-delta">
      <span className="text-muted break-all">{t('launchVs', {model: ref.name})}</span>
      <b className={e.perf >= ref.perf ? 'text-good' : 'text-warn'}>{t('launchSpeed')} {delta(e.perf, ref.perf)}</b>
      <span>W {delta(e.power, ref.power)}</span><span>{t('launchUnit')} {delta(e.unitCost, ref.unitCost)}</span>
    </div>}
    {outlook && <details className="mt-1">
      <summary className={'cursor-pointer ' + (outlook.plan.deficit !== null ? 'text-warn' : 'text-ink2')}>
        {t('riskDaily',{v:fmtMoney(e.rdCost/e.rdDays)})} · {t('riskCash',{v:fmtMoney(outlook.plan.cash90)})}
      </summary>
      <CashPreview value={outlook}/>
    </details>}
    {outlook && <FundingGap S={S} draft={e}/>}
    {S.company.cash < e.rdCost * .1 && <p className="text-warn">{t('riskStart',{v:fmtMoney(e.rdCost*.1)})}</p>}
    {S.months.length>=12 && e.rdCost>sales && <p className="text-warn">{t('riskOverYear',{v:fmtMoney(sales)})}</p>}
    {(F.risc || c.node.idx >= 2 || cache) && <details className="mt-1" data-testid="core-effect">
      <summary className="cursor-pointer text-accent">{t('launchWhy')} · {spec.isa === 'risc' ? 'RISC' : 'CISC'} / IPC {e.ipc.toFixed(2)}</summary>
      <p className="my-2">{t(spec.isa === 'risc' ? 'launchRisc' : spec.isa === 'cisc32' ? 'launch68' : 'launchCisc')}</p>
      {!parent && <table className="w-full text-right num">
        <caption className="text-left text-muted">{t('launchArch')}</caption>
        <thead><tr><th className="text-left">ISA</th><th>{t('launchSpeed')}</th><th>W</th><th>{t('rdCost')}</th></tr></thead>
        <tbody>{variants.map(isa => {
          const selected = isa === (spec.isa || 'cisc');
          const v = selected ? e : planDesign(S, { ...spec, isa, layout: undefined });
          return <tr key={isa} className={selected ? 'text-accent' : ''}>
            <td className="text-left">{isa === 'cisc32' ? 'CISC 68k' : isa.toUpperCase()}</td>
            {v.errors.length ? <td colSpan={3}>{t('e_' + v.errors[0])}</td> :
              <><td>{fmtPerf(v.perf)}</td><td>{v.power.toFixed(2)}</td><td>{fmtMoney(v.rdCost)}</td></>}
          </tr>;
        })}</tbody>
      </table>}
      {cache && !cache.errors.length && <p className="mt-2 text-muted">{t('launchCache')} · {t('launchSpeed')} {delta(e.perf, cache.perf)} · W {delta(e.power, cache.power)} · R&D {delta(e.rdCost, cache.rdCost)}</p>}
    </details>}
  </section>;
}
