import { t } from '../../i18n/t';
import { techName } from '../../i18n/names';
import { designSpeed, fmtFreq, fmtMoney, fmtPct, fmtPerf } from '../../sim';
import { dispatch } from '../game/engine';
import { Bar, Card, Kpi, Kpis } from '../chrome/Kit';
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
    <>
      {S.projects.map((p) => {
        const speed = designSpeed(S, p.invest, p.started);
        const e = p.est;
        return (
          <Card
            key={p.id}
            title={
              <>
                {p.name} {p.brand ? <span className="text-muted">{p.brand}</span> : null}
              </>
            }
          >
            <p className="text-muted text-[11px]">
              {techName('node', p.spec.node)} · {techName('trans', p.spec.trans)} · {p.spec.pkg} · {fmtFreq(p.spec.freq)} · {p.spec.area} mm² ·{' '}
              {p.spec.cores} {t('cores').toLowerCase()}
              {p.est.derivative ? <span className="text-good"> · {t(p.est.minorRev ? 'revBadge' : 'derivBadge')}</span> : null}
            </p>
            {p.waiting ? <p className="text-warn text-[11px]">⏳ {t('waitingNode', { n: techName('node', p.spec.node) })}</p> : null}
            <div className="flex gap-2 items-center flex-wrap">
              {t('progress')}: <Bar frac={p.progress / p.days} /> <b>{Math.floor((p.progress / p.days) * 100)}%</b> ·{' '}
              {t('eta', { d: Math.max(1, Math.ceil((p.days - p.progress) / speed)) })} · {t('spent')}: {fmtMoney(p.spent)}
            </div>
            <Kpis>
              <Kpi label={t('performance')} value={fmtPerf(e.perf)} />
              <Kpi label={t('power')} value={e.power.toFixed(1) + ' W'} />
              <Kpi label={t('heat')} value={e.temp.toFixed(0) + ' °C'} />
              <Kpi label={t('yield')} value={fmtPct(e.yield)} />
              <Kpi label={t('unitCost')} value={fmtMoney(e.unitCost)} />
            </Kpis>
            <div className="grid md:grid-cols-[190px_1fr_220px] gap-2 items-center">
              <span className="text-muted">{t('invest')}</span>
              <input
                type="range"
                data-testid={'proj-invest-' + p.id}
                min={0.25}
                max={3}
                step={0.05}
                value={p.invest}
                onChange={(ev) => {
                  dispatch(S, { t: 'invest', pid: p.id, v: +ev.target.value });
                  bump();
                }}
              />
              <span className="text-accent text-xs font-mono text-right" data-testid={'proj-speed-' + p.id}>
                {t('investHint', { m: p.invest.toFixed(2), c: fmtMoney(p.baseDaily * p.invest), s: speed.toFixed(2) })}
              </span>
            </div>
            <div className="flex justify-end">
              <button
                className="btn danger"
                onClick={() =>
                  ask(
                    sh,
                    t('confirmCancel', { name: p.name }),
                    () => {
                      dispatch(S, { t: 'cancel', pid: p.id });
                      bump();
                    },
                    bump,
                  )
                }
              >
                {t('cancel')}
              </button>
            </div>
          </Card>
        );
      })}
    </>
  );
}
