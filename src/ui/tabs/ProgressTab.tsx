import { t } from '../../i18n/t';
import { techName } from '../../i18n/names';
import { fmtFreq, fmtMoney, fmtPct, fmtPerf } from '../../sim';
import { FundingGap, remainingDesign } from '../chrome/ProjectSpend';
import { dispatch } from '../game/engine';
import { Badge, Bar, Card, Kpi, RevBadge } from '../chrome/Kit';
import { Icon } from '../chrome/Icons';
import { ask, useShell } from '../game/store';

export function ProgressTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  if (!S.projects.length)
    return (
      <Card title={t('tab_progress')}>
        <p className="text-muted">{t('noProjects')}</p>
      </Card>
    );
  return (
    // CI fix: auto-fit (not auto-fill) lets a single project stretch over the full width, and 720 px keeps two
    // projects side by side only on very wide screens, so the five KPI labels («СЕБЕСТОИМОСТЬ») never get a ~105 px column.
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,720px),1fr))' }}>
      <div className="col-span-full empty:hidden"><FundingGap S={S}/></div>
      {S.projects.map((p) => {
        const { speed, daily, days, remaining } = remainingDesign(S, p);
        const e = p.est;
        const frac = p.progress / p.days;
        return (
          <Card
            key={p.id}
            className="mb-0"
            title={
              <>
                <Icon name="design" size={16} className="text-accent" /> {p.name} <RevBadge rev={p.rev ?? p.spec.rev} /> {p.brand ? <span className="text-muted font-normal">{p.brand}</span> : null}
                {p.est.derivative ? <Badge tone="good">{t(p.est.minorRev ? 'revBadge' : 'derivBadge')}</Badge> : null}
              </>
            }
            right={
              <button
                className="btn danger sm"
                onClick={() => ask(sh, t('confirmCancel', { name: p.name }), () => { dispatch(S, { t: 'cancel', pid: p.id }); bump(); }, bump)}
              >
                {t('cancel')}
              </button>
            }
          >
            <p className="num text-muted text-[11px] m-0 mb-1.5">
              {techName('node', p.spec.node)} · {techName('trans', p.spec.trans)} · {p.spec.pkg} · {fmtFreq(p.spec.freq)} · {p.spec.area} mm² · {p.spec.cores}C
            </p>
            {p.waiting ? <p className="text-warn text-[11px] m-0 mb-1">⏳ {t('waitingNode', { n: techName('node', p.spec.node) })}</p> : null}
            <div className="flex gap-3 items-center">
              <Bar frac={frac} />
              <b className="num text-[15px] text-accent w-12 text-right">{Math.floor(frac * 100)}%</b>
            </div>
            <div className="num flex flex-wrap gap-2 justify-between text-[11px] text-muted mt-0.5">
              {!p.waiting && <span data-testid={'proj-eta-' + p.id}>{t('eta', { d: days })}</span>}
              <span data-testid={'proj-remaining-' + p.id} className="text-ink2">
                {p.waiting ? t('projectStandby', { cost: fmtMoney(daily) }) : t('projectLeft', { cost: fmtMoney(remaining) })}
              </span>
              <span>{t('spent')}: {fmtMoney(p.spent)}</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5 my-2">
              <Kpi sm label={t('perf')} value={fmtPerf(e.perf)} />
              <Kpi sm label={t('power')} value={e.power.toFixed(1) + ' W'} />
              <Kpi sm label={t('heat')} value={e.temp.toFixed(0) + '°'} />
              <Kpi sm label={t('yield')} value={fmtPct(e.yield)} />
              <Kpi sm label={t('unitCost')} value={fmtMoney(e.unitCost)} />
            </div>
            {!p.waiting && <div className="grid grid-cols-[120px_1fr_auto] gap-3 items-center text-[12px]">
              <span className="text-ink2" data-tip={t('invest')}>{t('crunch')}</span>
              <input
                type="range"
                className="accent-[#22c3a6]"
                data-testid={'proj-invest-' + p.id}
                aria-label={t('crunch')}
                min={0.25}
                max={3}
                step={0.05}
                value={p.invest}
                onChange={(ev) => { dispatch(S, { t: 'invest', pid: p.id, v: +ev.target.value }); bump(); }}
              />
              <span className="text-accent num text-right text-[11px]" data-testid={'proj-speed-' + p.id}>
                {t('investHint', { m: p.invest.toFixed(2), c: fmtMoney(daily), s: speed.toFixed(2) })}
              </span>
            </div>}
          </Card>
        );
      })}
    </div>
  );
}
