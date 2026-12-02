import { MARKETING } from '../../data/marketing';
import { mktName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { campaignCost, fmtMoney, gameYear, initPlatform, toolchainMult } from '../../sim';
import { dispatch } from '../game/engine';
import { Bar, Card } from '../chrome/Kit';
import { fail, useShell } from '../game/store';

export function MarketingTab() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const y = gameYear(S);
  const c = S.campaign;
  const pf = initPlatform(S);
  return (
    <>
      <Card title={t('brandLevel')}>
        <div className="flex items-center gap-2">
          <b>{S.company.brand.toFixed(1)}/100</b>
          <Bar frac={S.company.brand / 100} />
        </div>
      </Card>
      <Card title={t('sdkSection')}>
        <div className="flex flex-col gap-2 text-xs">
          <label className="flex items-center justify-between gap-2 flex-wrap">
            <span>{t('sdkBudgetLbl')}: <b>{fmtMoney(pf.sdkBudget)}</b></span>
            <input
              type="range"
              data-testid="sdk-budget-slider"
              min={0}
              max={10_000_000}
              step={250_000}
              value={pf.sdkBudget}
              onChange={(e) => fail(sh, dispatch(S, { t: 'sdkBudget', v: +e.target.value }), bump)}
              className="w-56"
            />
          </label>
          <div className="text-muted">{t('toolchainMult', { m: toolchainMult(S).toFixed(2) })}</div>
          <label className="flex gap-2 items-center">
            <input
              type="checkbox"
              data-testid="coop-mdf-check"
              disabled={y < 1991}
              checked={pf.coopMdf}
              onChange={(e) => fail(sh, dispatch(S, { t: 'coopMdf', on: e.target.checked }), bump)}
            />
            <span>{t('coopMdfBtn')}</span>
          </label>
        </div>
      </Card>
      <Card title={t('activeCampaign')}>
        {c ? (
          <div className="flex items-center gap-2">
            <b>{mktName(c.id)}</b>
            <Bar frac={1 - c.left / c.days} tone="orange" />
            <span>
              {c.left} {t('days')}
            </span>
          </div>
        ) : (
          <p className="text-muted">{t('none')}</p>
        )}
      </Card>
      <Card title={t('campaigns')}>
        <p className="text-muted text-[11px]">{t('oneAtATime')}</p>
        {MARKETING.map((m) => {
          const cost = campaignCost(S, m);
          const locked = y < m.year;
          const can = !locked && !c && S.company.cash >= cost;
          return (
            <div key={m.id} className={'flex justify-between gap-2 items-center py-1.5 border-b border-line/40 ' + (can ? '' : 'opacity-70')}>
              <div>
                <b>{mktName(m.id)}</b>{' '}
                {locked ? <span className="text-[10px] text-warn border border-[#5c4a1f] rounded px-1">{t('fromYear', { y: m.year })}</span> : null}{' '}
                <span className="text-muted text-[11px]">
                  {t('duration')} {m.days} {t('days')} · {t('demandBoost')} +{Math.round(m.boost * 100)}% · {t('brandGain')} +{m.brand}
                </span>
              </div>
              <button className={'btn ' + (can ? 'primary' : '')} disabled={!can} onClick={() => fail(sh, dispatch(S, { t: 'campaign', id: m.id }), bump)}>
                {t('launch')} {fmtMoney(cost)}
              </button>
            </div>
          );
        })}
      </Card>
    </>
  );
}
