import { fmtMoney, lineBudget, type LineEcon } from '../../sim';
import { t } from '../../i18n/t';
import type { GameState } from '../../types/state';
import { Icon } from './Icons';

/** One bar for the whole pool: chips (blue), contracts (violet), auto (teal), free (grey). */
export function LinePool({ S }: { S: GameState }) {
  const b = lineBudget(S);
  const w = (n: number) => (b.pool > 0 ? (n / b.pool) * 100 : 0) + '%';
  const rr = b.retail.reduce((a, r) => a + r.lines, 0);
  const cc = b.contracts.reduce((a, r) => a + r.lines, 0);
  // Round the load once. Two independently rounded half-lines add a phantom line.
  const tenths = Math.round(b.auto * 10);
  const auto = tenths / 10;
  const idle = (b.free * 10 - tenths) / 10;
  return (
    <div className="card mb-0 py-2" data-testid="line-pool" data-tip={t('ln_poolTip')}>
      <div className="flex items-center gap-3 text-[12px] flex-wrap">
        <span className="caps">{t('ln_pool')}</span>
        <div className="flex h-2.5 flex-1 min-w-[200px] rounded-full overflow-hidden bg-bg2 border border-line">
          <div style={{ width: w(rr) }} className="bg-blue" />
          <div style={{ width: w(cc) }} className="bg-violet" />
          <div style={{ width: w(b.auto) }} className="bg-accent/70" />
        </div>
        <span className="num" data-testid="line-pool-text">{t('ln_summary', { r: rr + cc, a: auto, f: idle, p: b.pool })}</span>
      </div>
      <div className="flex gap-3 text-[11px] text-muted mt-1">
        <span><i className="inline-block w-2 h-2 rounded-sm bg-blue mr-1" />{t('ln_pinnedRetail')} {rr}</span>
        <span><i className="inline-block w-2 h-2 rounded-sm bg-violet mr-1" />{t('ln_pinnedContract')} {cc}</span>
        <span><i className="inline-block w-2 h-2 rounded-sm bg-accent/70 mr-1" />{t('ln_autoLbl')} {auto}</span>
      </div>
    </div>
  );
}

/** −/+ stepper that can never exceed `max` (free lines + own pin). 0 = auto. */
export function LineStepper({ value, max, onSet, testid }: { value: number; max: number; onSet: (n: number) => void; testid: string }) {
  const set = (n: number) => onSet(Math.max(0, Math.min(max, Math.round(Number.isFinite(n) ? n : 0))));
  return (
    <span className="inline-flex items-center gap-1" data-tip={t('ln_stepTip', { m: max })}>
      <button type="button" className="btn sm px-1.5" aria-label="−" disabled={value <= 0} data-testid={testid + '-dec'} onClick={() => set(value - 1)}><Icon name="down" size={12} /></button>
      <input type="number" aria-label={t('ln_stepTip', { m: max })} min={0} max={max} data-testid={testid} className="field w-14 num h-7 text-center" value={value} onChange={(e) => set(+e.target.value)} />
      <button type="button" className="btn sm px-1.5" aria-label="+" disabled={value >= max} data-testid={testid + '-inc'} onClick={() => set(value + 1)}><Icon name="up" size={12} /></button>
      <span className="text-muted text-[11px] num">{t('ln_max', { m: max })}</span>
    </span>
  );
}

/** Compact "margin per line per month" chip; the tooltip says why the allocator put lines here. */
export function LineEconChip({ e }: { e?: LineEcon }) {
  if (!e) return null;
  const tip = t('ln_econTip', { why: t('ln_why_' + e.why), l: e.lines.toFixed(1), m: fmtMoney(e.perMonth) });
  return (
    <span className={'chip num ' + (e.perMonth <= 0 ? 'border-bad/60 text-bad' : e.why === 'priority' ? 'border-warn/60 text-warn' : 'text-ink2')} data-testid={'line-econ-' + e.kind + '-' + e.id} data-tip={tip}>
      {t('ln_margin', { m: fmtMoney(e.perMonth) })}
    </span>
  );
}
