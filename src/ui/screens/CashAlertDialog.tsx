// T-28 (audit 058 #4): the game pauses when the runway drops under a month, when cash goes negative and 30 days
// before bankruptcy, and offers a loan sized to cover the gap plus three months of the current burn.
import { t } from '../../i18n/t';
import { fmtMoney, loanLimit } from '../../sim';
import type { GameState } from '../../types/state';
import { dispatch } from '../game/engine';
import { fail, pushToast, useShell } from '../game/store';

export function loanOffer(S: GameState): { amount: number; room: number; burn: number } {
  const m = S.months[S.months.length - 1];
  const burn = m && m.net < 0 ? -m.net : 0;
  const room = Math.max(0, Math.floor(loanLimit(S) - S.company.debt));
  const need = Math.max(0, -S.company.cash) + 3 * burn;
  const unit = need > 10_000_000 ? 1_000_000 : 100_000;
  const want = Math.max(unit, Math.ceil(need / unit) * unit);
  return { amount: Math.min(room, want), room, burn };
}

export function CashAlertDialog() {
  const { sh, bump } = useShell();
  const S = sh.S;
  const a = sh.cashAlert;
  if (!S || !a || sh.modal) return null;
  const { amount, room, burn } = loanOffer(S);
  const close = (resume: boolean) => { sh.cashAlert = null; if (resume) sh.paused = false; bump(); };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3" data-testid="cash-alert" onMouseDown={(e) => { if (e.target === e.currentTarget) close(false); }}>
      <div className={'card max-w-[520px] w-full ' + (a.level === 'low' ? 'border-warn' : 'border-bad')} role="dialog">
        <h3 className={'m-0 mb-2 ' + (a.level === 'low' ? 'text-warn' : 'text-bad')}>{t('cash_alert_' + a.level, { d: a.days })}</h3>
        <p className="my-2 text-xs num">
          {t('cash_alert_body', { cash: fmtMoney(S.company.cash), burn: fmtMoney(burn), room: fmtMoney(room) })}
        </p>
        <p className="my-2 text-[11px] text-muted">{t('cash_alert_hint')}</p>
        <div className="flex flex-wrap gap-2 mt-3 justify-end">
          {amount > 0 ? (
            <button
              className="btn primary"
              data-testid="cash-alert-loan"
              onClick={() => {
                const r = dispatch(S, { t: 'loan', v: amount });
                if (!r.ok) { fail(sh, r, bump); return; }
                pushToast(sh, t('loanTaken', { a: fmtMoney(amount) }), 'good');
                close(false);
              }}
            >
              {t('cash_alert_loan', { a: fmtMoney(amount) })}
            </button>
          ) : <span className="text-bad text-[11px] self-center">{t('cash_alert_noRoom')}</span>}
          <button className="btn" data-testid="cash-alert-finance" onClick={() => { sh.tab = 'finance'; close(false); }}>{t('cash_alert_finance')}</button>
          <button className="btn" data-testid="cash-alert-continue" onClick={() => close(true)}>{t('cash_alert_continue')}</button>
        </div>
      </div>
    </div>
  );
}
