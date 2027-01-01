// R&D organisation strip: engineers (target, auto hiring), equipment fund, active topics with priority, the queue.
import { ENGINEER_SALARY, EQUIP_PER_ENG_MONTH } from '../../data/research';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { getLang } from '../../i18n/lang';
import { allocate, autoStaffCap, queueAffordable, researchInfo, equipMult, fmtMoney, jobEta, jobFrac, jobSpeed, rnd, staffNeed, techKey } from '../../sim';
import { dispatch } from '../game/engine';
import type { GameState } from '../../types/state';
import { fail, useShell } from '../game/store';

export function StaffBar({ S, onSelect }: { S: GameState; onSelect: (k: string) => void }) {
  const { sh, bump } = useShell();
  const R = rnd(S);
  const sdkBudget = S.platform?.sdkBudget ?? 0;
  const need = Math.ceil(staffNeed(S));
  const al = allocate(S);
  const run = (c: Parameters<typeof dispatch>[1]) => fail(sh, dispatch(S, c), bump);
  const norm = Math.round((R.staff * EQUIP_PER_ENG_MONTH) / 1e4) * 1e4;
  const guard = R.auto !== false ? autoStaffCap(S) : null;
  const q0 = R.queue[0];
  const q0Cost = q0 ? researchInfo(S, q0.cat, q0.id).cost : 0;
  const held = !!q0 && !queueAffordable(S, q0Cost);
  return (
    <div className="grid lg:grid-cols-[minmax(330px,1fr)_2fr] gap-3 mb-3">
      <div className="card mb-0">
        <div className="flex items-baseline gap-2">
          <span className="text-muted">{t('rw_staff')}</span>
          <b className="num text-[20px] text-blue">{Math.round(R.staff)}</b>
          <span className="text-muted">→ {Math.round(R.target)}</span>
          <span className={'ml-auto text-[11px] ' + (R.staff + 0.5 < need ? 'text-warn' : 'text-muted')}>{t('rw_staffNeed', { n: need })}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <label className="flex items-center gap-1 cursor-pointer" data-tip={t('rw_autoHint')}>
            <input type="checkbox" checked={R.auto !== false} onChange={(e) => run({ t: 'staff', auto: e.target.checked })} /> {t('rw_auto')}
          </label>
          <button className="btn" onClick={() => run({ t: 'staff', v: Math.max(0, R.target - 10) })}>−10</button>
          <input key={R.target} className="field w-[78px]" type="number" min={0} defaultValue={Math.round(R.target)} aria-label={t('rw_target')}
            onKeyDown={(e) => { if (e.key === 'Enter') run({ t: 'staff', v: +(e.target as HTMLInputElement).value }); }}
            onBlur={(e) => { if (+e.target.value !== Math.round(R.target)) run({ t: 'staff', v: +e.target.value }); }} />
          <button className="btn" onClick={() => run({ t: 'staff', v: R.target + 10 })}>+10</button>
          <button className="btn" onClick={() => run({ t: 'staff', v: need })}>= {need}</button>
          <span className="num text-muted text-[11px] ml-auto" data-tip={t('rw_salary', { v: fmtMoney((R.staff * ENGINEER_SALARY) / 12) })}>{fmtMoney((R.staff * ENGINEER_SALARY) / 12)}/{t('moShort')}</span>
        </div>
        {guard && guard.cap < guard.need ? (
          <div className="text-warn text-[11px] mt-1.5" data-testid="rd-hire-guard">
            {t('rw_hireGuard', { n: guard.cap, need: guard.need, m: Number.isFinite(guard.runway) ? guard.runway.toFixed(1).replace('.', getLang() === 'en' ? '.' : ',') : '∞' })}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-1.5 mt-2" data-tip={t('rdHint', { m: equipMult(S).toFixed(2) })}>
          <span className="text-muted text-[11px]">{t('rdBudget')}</span>
          <input key={S.company.rdBudget} aria-label={t('rdBudget')} className="field w-[110px]" type="number" min={0} step={10000} defaultValue={S.company.rdBudget}
            onKeyDown={(e) => { if (e.key === 'Enter') run({ t: 'rdBudget', v: +(e.target as HTMLInputElement).value }); }}
            onBlur={(e) => { if (+e.target.value !== S.company.rdBudget) run({ t: 'rdBudget', v: +e.target.value }); }} />
          <button className="btn" onClick={() => run({ t: 'rdBudget', v: norm })}>{fmtMoney(norm)}</button>
          <span className="chip border-accent/50 text-accent num ml-auto">×{equipMult(S).toFixed(2)}</span>
        </div>
        {R.staff === 0 && S.company.rdBudget > 0 && (
          <div className="text-warn text-xs mt-2" data-testid="idle-lab">
            {t('rw_idleLab', { v: fmtMoney(S.company.rdBudget / 30) })}
          </div>
        )}
        {sdkBudget > 0 && (
          <div className="mt-2 pt-2 border-t border-line text-xs" data-testid="sdk-recurring">
            <div>{t('rw_sdkRecurring', { v: fmtMoney(sdkBudget) })}</div>
            <button type="button" className="btn mt-1.5" data-testid="stop-sdk-budget" onClick={() => run({ t: 'sdkBudget', v: 0 })}>
              {t('rw_stopSdk')}
            </button>
          </div>
        )}
      </div>
      <div className="card mb-0">
        <div className="flex gap-4 flex-wrap">
          <div className="flex-[3] min-w-[280px]">
            <div className="caps mb-1">{t('rw_active')} · {S.researching.length}/12</div>
            {!S.researching.length ? <p className="text-muted m-0">{t('rw_empty')}</p> : null}
            {S.researching.map((j, i) => {
              const fr = jobFrac(j);
              const eta = jobEta(S, j, al[i]);
              return (
                <div key={j.cat + j.id} className="flex items-center gap-2 py-0.5">
                  <button className="text-left min-w-[150px] max-w-[190px] truncate bg-transparent border-0 text-ink cursor-pointer p-0 hover:text-accent" onClick={() => onSelect(techKey(j.cat, j.id))}>{techName(j.cat, j.id)}</button>
                  <span className="bar"><i className={j.delayed ? 'bg-warn' : 'bg-violet'} style={{ width: (fr * 100).toFixed(1) + '%' }} /></span>
                  <span className="text-[11px] w-[120px] text-right text-muted" data-testid={'job-eta-' + j.cat + '-' + j.id}>{Math.round(al[i])}/{Math.ceil(j.nominal || 1)} · ×{jobSpeed(S, j, al[i]).toFixed(2)} · {Number.isFinite(eta) ? eta + ' ' + t('days') : '∞'}</span>
                  <button className="btn px-1.5 py-0" data-tip={t('rw_up')} aria-label={t('rw_up')} onClick={() => run({ t: 'rmove', cat: j.cat, id: j.id, d: -1 })}>↑</button>
                  <button className="btn px-1.5 py-0" data-tip={t('rw_down')} aria-label={t('rw_down')} onClick={() => run({ t: 'rmove', cat: j.cat, id: j.id, d: 1 })}>↓</button>
                </div>
              );
            })}
          </div>
          <div className="flex-[2] min-w-[200px]">
            <div className="caps mb-1" data-tip={t('rw_queueHint')}>{t('rw_queue')} · {R.queue.length}</div>
            {!R.queue.length ? <p className="text-muted text-[11px] m-0">{t('rw_queueHint')}</p> : null}
            {held ? <p className="text-warn text-[11px] m-0 mb-1" data-testid="rd-queue-held">{t('rw_queueHeld', { cost: fmtMoney(q0Cost) })}</p> : null}
            {R.queue.map((q, i) => (
              <div key={q.cat + q.id} className="flex items-center gap-1.5 py-0.5">
                <span className="text-muted w-5">{i + 1}.</span>
                <button className="flex-1 text-left truncate bg-transparent border-0 text-ink cursor-pointer p-0 hover:text-accent" onClick={() => onSelect(techKey(q.cat, q.id))}>{techName(q.cat, q.id)}</button>
                <button className="btn px-1.5 py-0" onClick={() => run({ t: 'rmove', cat: q.cat, id: q.id, d: -1 })}>↑</button>
                <button className="btn px-1.5 py-0" onClick={() => run({ t: 'runqueue', cat: q.cat, id: q.id })}>✕</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
