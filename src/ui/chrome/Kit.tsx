import type { ReactNode } from 'react';
import { Icon } from './Icons';

/** Panel. `right` — actions/badges aligned with the title; `tip` — long explanation shown on hover of an ⓘ mark. */
export function Card({ title, children, className = '', right, tip }: { title?: ReactNode; children: ReactNode; className?: string; right?: ReactNode; tip?: string }) {
  return (
    <section className={'card ' + className}>
      {title || right ? (
        <div className="flex items-center justify-between gap-2 mb-2 min-h-6">
          <h2 className="text-[14px] font-semibold text-ink m-0 flex items-center gap-1.5">
            {title}
            {tip ? <Tip text={tip} /> : null}
          </h2>
          {right ? <div className="flex items-center gap-1.5 flex-wrap justify-end">{right}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Hover help: the global TipLayer renders any `data-tip` attribute, so long explanations stay out of the layout. */
export function Tip({ text }: { text: string }) {
  return (
    <span data-tip={text} className="inline-flex text-muted hover:text-accent cursor-help align-middle">
      <Icon name="info" size={14} />
    </span>
  );
}

export function Kpis({ children, min = 140 }: { children: ReactNode; min?: number }) {
  return <div className="grid gap-2 my-2" style={{ gridTemplateColumns: `repeat(auto-fill,minmax(${min}px,1fr))` }}>{children}</div>;
}

export type Tone = 'neg' | 'pos' | 'warn' | 'muted' | 'violet';
export const toneText = (tone?: Tone) =>
  tone === 'neg' ? 'text-bad' : tone === 'pos' ? 'text-good' : tone === 'warn' ? 'text-warn' : tone === 'muted' ? 'text-muted' : tone === 'violet' ? 'text-violet' : 'text-blue';

export function Kpi({ label, value, tone, sub, tip, sm }: { label: string; value: ReactNode; tone?: Tone; sub?: ReactNode; tip?: string; sm?: boolean }) {
  return (
    <div className={'kpi' + (sm ? ' px-2 py-1.5' : '')} data-tip={tip ?? label}>
      {/* T-28 (audit 058 #20): at 1280 px labels wrap to two lines and numbers wrap at a space instead of «527.13 GI…» */}
      {/* CI fix: the label uses the KPI's horizontal padding (negative margin), so long single words such as
          «ПРОИЗВОДИТЕЛЬНОСТЬ» stay on one line even with a wider fallback font (DejaVu Sans on Linux CI). */}
      <span className={'caps block leading-tight line-clamp-2 break-words ' + (sm ? '-mx-1.5' : '-mx-3')}>{label}</span>
      <b className={toneText(tone) + (sm ? ' text-[13px]! leading-5! block [overflow-wrap:anywhere]' : ' block leading-tight [overflow-wrap:anywhere]')}>{value}</b>
      {sub ? <span className="block text-[11px] text-muted truncate">{sub}</span> : null}
    </div>
  );
}

/** Signed delta with arrow (dual coding: colour + shape). */
export function Delta({ v, children }: { v: number; children: ReactNode }) {
  return (
    <span className={'num inline-flex items-center gap-0.5 ' + (v < 0 ? 'text-bad' : 'text-good')}>
      {v < 0 ? '▼' : '▲'} {children}
    </span>
  );
}

const BADGE: Record<string, string> = {
  good: 'border-good/60 text-good bg-good-tint',
  warn: 'border-warn/60 text-warn bg-warn-tint',
  bad: 'border-bad/60 text-bad bg-bad-tint',
  blue: 'border-blue/50 text-blue bg-blue-tint',
  violet: 'border-violet/50 text-violet bg-violet-tint',
  accent: 'border-accent/60 text-accent bg-accent-tint',
  muted: 'border-line text-muted bg-bg2',
};
export function Badge({ tone = 'muted', children, tip }: { tone?: keyof typeof BADGE | string; children: ReactNode; tip?: string }) {
  return (
    <span className={'chip ' + (BADGE[tone] || BADGE.muted)} data-tip={tip}>
      {children}
    </span>
  );
}

/** Segmented control (filters, ranges). */
export function Seg<T extends string>({ value, options, onChange, testid }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void; testid?: string }) {
  return (
    <div className="inline-flex rounded-md border border-line bg-bg2 p-0.5 gap-0.5">
      {options.map(([k, label]) => (
        <button
          key={k}
          type="button"
          data-testid={testid ? testid + '-' + k : undefined}
          className={'px-2.5 py-0.5 rounded text-[12px] cursor-pointer whitespace-nowrap ' + (value === k ? 'bg-accent2 text-white' : 'text-muted hover:text-ink')}
          onClick={() => onChange(k)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Bar({ frac, tone }: { frac: number; tone?: 'violet' | 'orange' | 'red' | 'green' | 'blue' }) {
  const bg =
    tone === 'violet'
      ? 'bg-violet'
      : tone === 'orange'
        ? 'bg-warn'
        : tone === 'red'
          ? 'bg-bad'
          : tone === 'green'
            ? 'bg-good'
            : tone === 'blue'
              ? 'bg-blue'
              : 'bg-linear-to-r from-accent2 to-accent';
  return (
    <span className="bar">
      <i className={bg} style={{ width: Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%' }} />
    </span>
  );
}

/** Thin horizontal stacked bar (shares by segment etc.). */
export function Stack({ parts }: { parts: { v: number; color: string; label: string }[] }) {
  const tot = parts.reduce((a, b) => a + Math.max(0, b.v), 0) || 1;
  return (
    <span className="flex h-2 w-full rounded-full overflow-hidden bg-bg2 border border-line">
      {parts.map((p) =>
        p.v > 0 ? <i key={p.label} data-tip={p.label} style={{ width: (100 * p.v) / tot + '%', background: p.color }} className="block h-full" /> : null,
      )}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted text-xs m-0 py-1">{children}</p>;
}

/** Formats revision pill ('B' -> 'Rev.B') cleanly outside the model name. */
export function RevBadge({ rev }: { rev?: string }) {
  const clean = (rev || '').trim().replace(/^rev\.?\s*/i, '');
  if (!clean) return null;
  return <Badge tone="accent">{'Rev.' + clean}</Badge>;
}
