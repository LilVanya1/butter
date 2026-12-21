import { useState } from 'react';
import { getLang } from '../../i18n/lang';
import { t } from '../../i18n/t';
import { FOUNDRY_PARTNERS, fmtMoney, gameYf, quoteFoundry } from '../../sim';
import type { FoundryPartnerId } from '../../types/platform';
import { dispatch } from '../game/engine';
import { ask, fail, useShell } from '../game/store';

export function FoundryOrder() {
  const { sh, bump } = useShell();
  const S = sh.S!;
  const fd = S.foundry!;
  const [draft, setDraft] = useState(String(fd.quotaLines));
  const quota = Number(draft);
  const quote = quoteFoundry(S, quota);
  const valid = draft !== '' && Number.isSafeInteger(quota) && quota >= 0;
  const change = (partner: FoundryPartnerId) => {
    const apply = () => fail(sh, dispatch(S, { t: 'foundryPartner', partner }), bump);
    if (S.setup?.economy === 2 && (fd.quotaLines || (fd.wsaUntilDay ?? 0) > S.day)) {
      ask(sh, t('cancelReservation'), apply, bump);
    } else apply();
  };
  return (
    <div className="mt-2 text-xs border-t border-line pt-2">
      <div className="flex flex-wrap gap-2 items-center">
        <label>{t('foundryPartner')}{' '}
          <select className="field" data-testid="foundry-partner" value={fd.foundryPartner}
            onChange={e => change(e.target.value as FoundryPartnerId)}>
            {FOUNDRY_PARTNERS.filter(p => gameYf(S) >= p.from || p.id === fd.foundryPartner).map(p => (
              <option key={p.id} value={p.id}>{getLang() === 'ru' ? p.name : p.nameEn}</option>
            ))}
          </select>
        </label>
        <label>{t('foundryQuota')}{' '}
          <input type="number" data-testid="foundry-quota" min={0} max={quote.limit}
            className="field w-20" value={draft} onChange={e => setDraft(e.target.value)} />
        </label>
        <button type="button" className="btn primary text-xs" data-testid="btn-order-foundry"
          disabled={!valid || (quote.deposit > 0 && S.company.cash < quote.deposit)}
          onClick={() => {
            const result = dispatch(S, { t: 'orderFoundry', n: quota });
            if (result.ok) setDraft(String(quote.accepted));
            fail(sh, result, bump);
          }}>
          {t('applyQuota', { cost: fmtMoney(quote.deposit) })}
        </button>
      </div>
      <div className="num mt-2 flex flex-wrap gap-x-4 gap-y-1" data-testid="quota-quote" aria-live="polite">
        <b className={!valid || quote.reason ? 'text-warn' : 'text-accent'}>
          {valid ? t('quotaAccepted', { n: quote.accepted, max: quote.limit }) : t('quotaInvalid')}
        </b>
        {valid && <>
          <span>{t('quotaMonthly', { fee: fmtMoney(quote.monthly) })}</span>
          <span>{t(quote.shortfall ? 'quotaShort' : 'quotaSpot', { n: +(quote.shortfall || quote.spot).toFixed(2) })}</span>
          <span>{t('quotaTotal', { n: +quote.available.toFixed(2) })}</span>
          {quote.deposit > 0 && S.company.cash < quote.deposit && <span className="text-warn">{t('notEnoughCash')}</span>}
        </>}
      </div>
    </div>
  );
}
