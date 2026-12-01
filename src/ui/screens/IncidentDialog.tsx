// 0.0.3b: a pending scandal (see sim/fun). The choice is a logged command, so replays stay identical.
import { t } from '../../i18n/t';
import { fmtDate, fmtMoney } from '../../sim';
import { INCIDENT_CHOICES } from '../../sim/fun';
import { dispatch } from '../game/engine';
import { fail, useShell } from '../game/store';

export function IncidentDialog() {
  const { sh, bump } = useShell();
  const S = sh.S;
  const inc = S?.fun?.inc;
  if (!S || !inc || sh.modal) return null;
  const choices = INCIDENT_CHOICES[inc.id];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50" data-testid="incident">
      <div className="card max-w-[520px] border-warn">
        <h3 className="m-0 mb-2 text-warn">{t('inc_title_' + inc.id)}</h3>
        <p className="my-2">{t('nw_fun_inc_' + inc.id, { name: inc.name, cost: fmtMoney(inc.cost) })}</p>
        <div className="flex flex-col gap-1.5 my-3">
          {choices.map((c) => (
            <button
              key={c}
              className={'btn text-left ' + (c === choices[0] ? 'primary' : '')}
              onClick={() => {
                const r = dispatch(S, { t: 'incident', c });
                if (!r.ok) fail(sh, r, bump);
                else { sh.paused = false; bump(); }
              }}
            >
              {t('inc_' + inc.id + '_' + c, { cost: fmtMoney(c === 'keychain' ? inc.cost * 0.15 : inc.cost) })}
            </button>
          ))}
        </div>
        <p className="text-muted text-[11px] m-0">{t('inc_deadline', { d: fmtDate(inc.until) })}</p>
      </div>
    </div>
  );
}
