import { t } from '../../i18n/t';
import { techName } from '../../i18n/names';
import { cancelProject, fmtFreq, fmtMoney, fmtPct, fmtPerf, labRef, setInvest } from '../../sim';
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
  const bonus = 1 + 0.25 * Math.min(1, S.company.rdBudget / labRef());
  return (
    <>
      {S.projects.map((p) => {
        const speed = Math.pow(p.invest, 0.75) * bonus;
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
            </p>
            <div className="flex gap-2 items-center flex-wrap">
              {t('progress')}: <Bar frac={p.progress / p.days} /> <b>{Math.floor((p.progress / p.days) * 100)}%</b> ·{' '}
              {t('eta', { d: Math.ceil((p.days - p.progress) / speed) })} · {t('spent')}: {fmtMoney(p.spent)}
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
                min={0.25}
                max={3}
                step={0.05}
                value={p.invest}
                onChange={(ev) => {
                  setInvest(S, p.id, +ev.target.value);
                  bump();
                }}
              />
              <span className="text-accent text-xs font-mono text-right">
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
                      cancelProject(S, p.id);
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
