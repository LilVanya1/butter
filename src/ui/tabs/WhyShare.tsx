import type { SegmentDef } from '../../data/types';
import { t } from '../../i18n/t';
import { attractParts, type Offer } from '../../sim';

// 0.0.2b: «why this share» — the attractiveness factors of your best chip against the segment leader
// (or the runner-up when you lead). Share ∝ total^2.2, so a ×0.8 factor costs about 40% of the share.
const KEYS = ['perf', 'price', 'power', 'heat', 'brand', 'novelty', 'x86', 'feat', 'platform', 'ecosystem', 'reliability', 'rep', 'boost'] as const;

export function WhyShare({ seg, rows, yf }: { seg: SegmentDef; rows: { o: Offer; w: number }[]; yf: number }) {
  const mine = rows.find((r) => r.o.owner === 'you');
  if (!mine) return null;
  const other = rows.find((r) => r.o.owner !== 'you');
  if (!other) return null;
  const a = attractParts(seg, mine.o, yf);
  const b = attractParts(seg, other.o, yf);
  const ratio = (x: number, y: number) => (y > 0 ? x / y : 1);
  return (
    <details className="mt-1.5 text-[11px]">
      <summary className="cursor-pointer text-muted">{t('whyShare', { you: mine.o.p?.name || '', them: other.o.q?.name || other.o.p?.name || '' })}</summary>
      <table className="w-full mt-1">
        <thead>
          <tr>
            <th className="text-left text-muted">{t('ws_factor')}</th>
            <th className="text-right text-muted">{t('you')}</th>
            <th className="text-right text-muted">{other.o.r?.name || ''}</th>
            <th className="text-right text-muted">×</th>
          </tr>
        </thead>
        <tbody>
          {KEYS.map((k) => {
            const q = ratio(a[k], b[k]);
            if (Math.abs(a[k] - 1) < 0.005 && Math.abs(b[k] - 1) < 0.005) return null;
            return (
              <tr key={k}>
                <td>{t('ws_' + k)}</td>
                <td className="text-right font-mono">{a[k].toFixed(2)}</td>
                <td className="text-right font-mono">{b[k].toFixed(2)}</td>
                <td className={'text-right font-mono ' + (q < 0.95 ? 'text-bad' : q > 1.05 ? 'text-good' : '')}>{q.toFixed(2)}</td>
              </tr>
            );
          })}
          <tr className="font-bold">
            <td>{t('ws_total')}</td>
            <td className="text-right font-mono">{a.total.toFixed(3)}</td>
            <td className="text-right font-mono">{b.total.toFixed(3)}</td>
            <td className="text-right font-mono">{ratio(a.total, b.total).toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
      <p className="text-muted">{t('ws_note')}</p>
    </details>
  );
}
