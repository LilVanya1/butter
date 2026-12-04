import { MARKETING } from '../../data/marketing';
import { mktName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { campaignCost, fmtMoney, gameYear } from '../../sim';
import { dispatch } from '../game/engine';
import { Badge, Bar, Card } from '../chrome/Kit';
import { Icon } from '../chrome/Icons';
import { Spark } from '../charts/Spark';
import { fail, useShell } from '../game/store';
import { SatCard } from './Satisfaction';

export function MarketingTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const y = gameYear(S);
  const c = S.campaign;
  const b = S.company.brand;
  return (
    <>
      <div className="grid lg:grid-cols-3 gap-3">
        <Card title={t('brandLevel')} className="mb-0" tip={t('ct_platformUnified')}>
          <div className="flex items-center gap-3">
            <b className="num text-[22px] text-accent">{b.toFixed(1)}</b>
            <span className="num text-muted">/ 100</span>
            <Bar frac={b / 100} />
          </div>
          <div className="mt-2 opacity-90"><Spark data={S.history.slice(-48).map((h) => h.score)} color="#22c3a6" h={26} /></div>
        </Card>
        <SatCard S={S} />
        <Card title={t('activeCampaign')} className="mb-0">
          {c ? (
            <div>
              <div className="flex items-center justify-between gap-2">
                <b className="text-warn">{mktName(c.id)}</b>
                <span className="num text-muted">{c.left} {t('days')}</span>
              </div>
              <div className="mt-2"><Bar frac={1 - c.left / c.days} tone="orange" /></div>
            </div>
          ) : (
            <p className="text-muted m-0">{t('none')}</p>
          )}
        </Card>
      </div>
      <Card title={t('campaigns')} className="mt-3" tip={t('oneAtATime')}>
        <div className="flex flex-col gap-1.5">
          {MARKETING.map((m) => {
            const cost = campaignCost(S, m);
            const locked = y < m.year;
            const can = !locked && !c && S.company.cash >= cost;
            const running = c?.id === m.id;
            return (
              <div key={m.id} className={'row ' + (running ? 'border-warn/60 bg-warn-tint/40' : locked ? 'opacity-55' : '')}>
                <div className="min-w-0">
                  <b className="font-medium">{mktName(m.id)}</b>{' '}
                  {locked ? <Badge tone="warn"><Icon name="lock" size={11} /> {m.year}</Badge> : null}
                  <div className="num text-[11px] text-muted flex gap-3 mt-0.5">
                    <span data-tip={t('duration')}>⏱ {m.days} {t('days')}</span>
                    <span data-tip={t('demandBoost')} className="text-good">▲ +{Math.round(m.boost * 100)}%</span>
                    <span data-tip={t('brandGain')} className="text-accent">★ +{m.brand}</span>
                  </div>
                </div>
                <button className={'btn ' + (can ? 'primary' : '')} disabled={!can} onClick={() => fail(sh, dispatch(S, { t: 'campaign', id: m.id }), bump)}>
                  {locked ? t('fromYear', { y: m.year }) : `${t('launch')} ${fmtMoney(cost)}`}
                </button>
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
