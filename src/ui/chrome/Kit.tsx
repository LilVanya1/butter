import type { ReactNode } from 'react';

export function Card({ title, children, className = '' }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={'card ' + className}>
      {title ? <h2 className="text-accent text-sm font-semibold mb-2">{title}</h2> : null}
      {children}
    </section>
  );
}

export function Kpis({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2 my-2">{children}</div>;
}

export function Kpi({ label, value, tone }: { label: string; value: ReactNode; tone?: 'neg' | 'pos' | 'warn' }) {
  const color = tone === 'neg' ? 'text-bad' : tone === 'pos' ? 'text-good' : tone === 'warn' ? 'text-warn' : 'text-blue';
  return (
    <div className="kpi">
      <span className="block text-[10px] text-muted">{label}</span>
      <b className={color}>{value}</b>
    </div>
  );
}

export function Bar({ frac, tone }: { frac: number; tone?: 'violet' | 'orange' | 'red' | 'green' }) {
  const bg =
    tone === 'violet'
      ? 'bg-violet'
      : tone === 'orange'
        ? 'bg-warn'
        : tone === 'red'
          ? 'bg-bad'
          : tone === 'green'
            ? 'bg-good'
            : 'bg-linear-to-r from-accent2 to-accent';
  return (
    <span className="bar">
      <i className={bg} style={{ width: Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%' }} />
    </span>
  );
}
