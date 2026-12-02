// Side panel of the research window: what a tech does, what it costs now (with the ahead / late multipliers),
// how long and how risky, what it needs and unlocks, and the actions.
import { PIONEER_D0 } from '../../data/research';
import { getLang } from '../../i18n/lang';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { allocate, etaRange, fmtMoney, jobEta, jobSpeed, techQuote } from '../../sim';
import { dispatch } from '../game/engine';
import type { TechCat } from '../../types/ids';
import type { GameState } from '../../types/state';
import { fail, useShell } from '../game/store';
import { techEffect } from './effects';
import type { Layout } from './layout';
import { nodeView, STATE_STYLE } from './nodeState';

const dec = (s: string) => (getLang() === 'en' ? s : s.replace('.', ','));
const f2 = (v: number) => dec(v >= 10 ? Math.round(v).toString() : v.toFixed(2).replace(/\.?0+$/, ''));

function Chip({ S, k, onSelect }: { S: GameState; k: string; onSelect: (k: string) => void }) {
  const [cat, id] = k.split(':') as [TechCat, string];
  const v = nodeView(S, cat, id);
  const st = STATE_STYLE[v.state];
  return (
    <button className="text-[11px] rounded-md px-1.5 py-0.5 mr-1 mb-1 border cursor-pointer" style={{ borderColor: st.stroke, color: st.text, background: st.fill }} onClick={() => onSelect(k)}>
      {techName(cat, id)} {v.inf.done ? '✓' : ''}
    </button>
  );
}

export function TechPanel({ S, L, sel, onSelect }: { S: GameState; L: Layout; sel: string | null; onSelect: (k: string) => void }) {
  const { sh, bump } = useShell();
  if (!sel) return <div className="card text-muted">{t('rw_select')}</div>;
  const [cat, id] = sel.split(':') as [TechCat, string];
  const v = nodeView(S, cat, id);
  const { inf } = v;
  const q = inf.quote;
  const job = S.researching.find((j) => j.cat === cat && j.id === id);
  const al = allocate(S);
  const ji = job ? S.researching.indexOf(job) : -1;
  const [lo, hi] = etaRange(q.days, q.sigma);
  const onTime = techQuote(cat, id, q.H);
  const run = (c: Parameters<typeof dispatch>[1]) => fail(sh, dispatch(S, c), bump);
  const st = STATE_STYLE[v.state];
  const reasonTxt = inf.reason && inf.reason !== 'done' && inf.reason !== 'active' ? t('r_' + inf.reason) : '';
  return (
    <div className="card text-[12.5px] leading-snug" data-testid="tech-panel">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-muted">{t('cat_' + cat)}</div>
          <h3 className="text-[15px] font-semibold m-0">{techName(cat, id)}</h3>
        </div>
        <span className="text-[10px] rounded px-1.5 py-0.5 border whitespace-nowrap" style={{ borderColor: st.stroke, color: st.text }}>
          {v.state === 'fresh' ? t('rw_stage_' + v.stage) : t('rw_legend_' + (v.state === 'done' ? 'done' : v.state === 'queued' ? 'avail' : v.state))}
          {v.state === 'queued' ? ' · #' + (v.queuePos + 1) : ''}
        </span>
      </div>
      <p className="my-2 text-ink/90">{techEffect(cat, id)}</p>
      <p className="text-muted my-1">
        {t('rw_hist', { y: q.H })}{q.ship !== q.H ? ' · ' + t('rw_ship', { y: q.ship }) : ''}
      </p>
      {v.state === 'fresh' ? <p className="text-good my-1">{t('rw_stageHint')}</p> : null}
      {job ? (
        <div className="my-2 p-2 rounded-lg border border-[#4b3d7a] bg-[#1a1636]">
          <div className="flex justify-between" data-testid="tech-job-progress"><b>{t('rw_progress', { p: Math.floor(v.frac * 100), d: Number.isFinite(jobEta(S, job, al[ji])) ? jobEta(S, job, al[ji]) : '∞' })}</b>{job.delayed ? <span className="text-warn">{t('rw_delayed')}</span> : null}</div>
          <div className="bar w-full mt-1"><i className="bg-violet" style={{ width: (v.frac * 100).toFixed(1) + '%' }} /></div>
          <div className="text-muted mt-1">{t('rw_teamN', { n: Math.round(al[ji]) })} / {Math.ceil(job.nominal || 1)} · {t('rw_speed', { v: jobSpeed(S, job, al[ji]).toFixed(2) })} · {fmtMoney(job.matSpent || 0)} / {fmtMoney(job.mat || 0)}</div>
          <div className="flex gap-1.5 mt-2">
            <button className="btn" onClick={() => run({ t: 'rmove', cat, id, d: -1 })}>↑ {t('rw_up')}</button>
            <button className="btn" onClick={() => run({ t: 'rmove', cat, id, d: 1 })}>↓</button>
            <button className="btn danger ml-auto" data-testid="tech-cancel" onClick={() => run({ t: 'rcancel', cat, id })}>{t('rw_cancel')}</button>
          </div>
        </div>
      ) : null}
      {!inf.done && !job ? (
        <div className="my-2 p-2 rounded-lg border border-line bg-bg2">
          <div className="text-[10px] uppercase tracking-wide text-muted mb-1">{t('rw_now')}</div>
          <div className={q.ahead > 0.05 ? 'text-[#ff9a6a] font-semibold' : q.late > 0.05 ? 'text-good' : 'text-muted'}>
            {q.ahead > 0.05
              ? t('rw_ahead', { a: dec(q.ahead.toFixed(1)), tm: f2(q.timeMult), cm: f2(q.costMult), r: Math.round(q.sigma * 128) })
              : q.late > 0.05 ? t('rw_late', { b: dec(q.late.toFixed(1)), tm: f2(q.timeMult), cm: f2(q.costMult) }) : t('rw_ontime')}
          </div>
          {q.known ? <div className="text-good">{t('rw_known')}</div> : null}
          <table className="w-full mt-1.5 text-[12px]">
            <tbody>
              <tr><td className="text-muted pr-2">{t('rw_cost')}</td><td><b>{fmtMoney(q.total)}</b> <span className="text-muted">({t('rw_costSplit', { l: fmtMoney(q.labor), m: fmtMoney(q.mat) })})</span></td></tr>
              <tr><td className="text-muted pr-2">{t('rw_time')}</td><td>{t('rw_eta', { d: q.days, a: lo, b: hi })}</td></tr>
              <tr><td className="text-muted pr-2">{t('rw_team')}</td><td>{t('rw_teamN', { n: Math.ceil(q.nominal) })}</td></tr>
            </tbody>
          </table>
          {q.ahead > 0.05 ? <div className="text-muted mt-1">{t('rw_ifOnTime', { y: q.H, c: fmtMoney(onTime.total), d: onTime.days })}</div> : null}
          {cat === 'node' && q.ahead > 0.05 ? <div className="text-warn mt-1">{t('rw_pioneer', { k: f2(1 + PIONEER_D0 * q.ahead), y: q.H })}</div> : null}
          {reasonTxt ? <div className="text-bad mt-1">{reasonTxt}</div> : null}
          <div className="flex flex-wrap gap-1.5 mt-2">
            <button className={'btn ' + (inf.can ? 'primary' : '')} data-testid="tech-start" disabled={!inf.can} onClick={() => run({ t: 'research', cat, id })}>{t('rw_start')}</button>
            {inf.queued
              ? <button className="btn" data-testid="tech-unqueue" onClick={() => run({ t: 'runqueue', cat, id })}>{t('rw_unqueue')}</button>
              : <button className="btn" data-testid="tech-queue" onClick={() => run({ t: 'rqueue', cat, id })}>{t('rw_queueBtn')}</button>}
            {(
              <button className="btn" data-testid="tech-license" disabled={!inf.canLicense} title={t(cat === 'node' ? 'rw_licHintNode' : 'rw_licHint')} onClick={() => run({ t: 'license', cat, id })}>{t('rw_license', { c: fmtMoney(inf.licFee) })}</button>
            )}
          </div>
          <div className="text-muted text-[11px] mt-1">{inf.licensable ? t(cat === 'node' ? 'rw_licHintNode' : 'rw_licHint') : t('rw_licAt', { y: dec(inf.licAt.toFixed(1)) })}</div>
        </div>
      ) : null}
      {(L.reqs.get(sel) || []).length ? (
        <div className="mt-2"><div className="text-[10px] uppercase tracking-wide text-muted mb-1">{t('rw_needs')}{inf.item.reqAny && inf.item.reqAny.length > 1 ? ' (любое / any)' : ''}</div>
          {(L.reqs.get(sel) || []).map((k) => <Chip key={k} S={S} k={k} onSelect={onSelect} />)}</div>
      ) : null}
      {(L.deps.get(sel) || []).length ? (
        <div className="mt-2"><div className="text-[10px] uppercase tracking-wide text-muted mb-1">{t('rw_unlocks')}</div>
          {(L.deps.get(sel) || []).map((k) => <Chip key={k} S={S} k={k} onSelect={onSelect} />)}</div>
      ) : null}
    </div>
  );
}
