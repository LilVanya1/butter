import { fmtDate } from '../display';
import { t } from '../../i18n/t';
import { dispatch } from '../game/engine';
import { fmtMoney } from '../../sim';
import { REGULATOR_CHOICES } from '../../sim/regulators/actions';
import { fail, useShell } from '../game/store';

export function RegulatorDialog() {
  const { sh, bump } = useShell();
  const S = sh.S;
  const reg = S?.reg?.active;
  if (!S || !reg || sh.modal) return null;
  const choices = REGULATOR_CHOICES[reg.id];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50" data-testid="regulator">
      <div className="card max-w-[540px] border-warn">
        <h3 className="m-0 mb-2 text-warn">{t('reg_title_' + reg.id)}</h3>
        <p className="my-2 text-xs">
          {t('reg_desc_' + reg.id, { rival: reg.rivalName || '', fine: fmtMoney(reg.fine), pct: (reg.royaltyPct * 100).toFixed(1) })}
        </p>
        <div className="flex flex-col gap-1.5 my-3">
          {choices.map((c) => (
            <button
              key={c}
              type="button"
              data-testid={'reg-choice-' + c}
              className={'btn text-left text-xs ' + (c === choices[0] ? 'primary' : '')}
              onClick={() => {
                const r = dispatch(S, { t: 'regulator', c });
                if (!r.ok) fail(sh, r, bump);
                else {
                  sh.paused = false;
                  bump();
                }
              }}
            >
              {t('reg_' + reg.id + '_' + c, {
                fine: fmtMoney(reg.fine),
                settle: fmtMoney(Math.round(reg.fine * (reg.id === 'antitrust' ? 0.55 : 0.65))),
                legal: fmtMoney(Math.round(reg.fine * 0.3)),
                pct: (reg.royaltyPct * 100).toFixed(1),
              })}
            </button>
          ))}
        </div>
        <p className="text-muted text-[11px] m-0">{t('reg_deadline', { d: fmtDate(reg.untilDay) })}</p>
      </div>
    </div>
  );
}
