// 0.0.5b user satisfaction: a compact badge on consumer chips and a card with the company trend.
import { t } from '../../i18n/t';
import type { SatParts } from '../../types/satisfaction';
import type { GameState, Product } from '../../types/state';
import { Badge, Bar, Card } from '../chrome/Kit';
import { Spark } from '../charts/Spark';

const tone = (v: number) => (v >= 60 ? 'good' : v >= 40 ? 'warn' : 'bad');
const TEXT: Record<string, string> = { good: 'text-good', warn: 'text-warn', bad: 'text-bad' };

function partsTip(v: number, parts?: SatParts): string {
  const lines = [t('sat_tip', { v })];
  if (parts) {
    lines.push(t('sat_value', { x: parts.value }), t('sat_era', { x: parts.era }), t('sat_fair', { x: parts.fair }), t('sat_heat', { x: parts.heat }), t('sat_rel', { x: parts.rel }));
  }
  return lines.join('\n');
}

export function SatBadge({ p }: { p: Product }) {
  if (p.sat === undefined) return null;
  return (
    <span data-testid={'sat-' + p.id}>
      <Badge tone={tone(p.sat)} tip={partsTip(p.sat, p.satParts)}>☺ {p.sat}</Badge>
    </span>
  );
}

export function SatCard({ S }: { S: GameState }) {
  const v = S.sat?.v;
  const hist = (S.sat?.hist || []).slice(-60).map((h) => h.v);
  const word = v === undefined ? 0 : Math.max(-0.5, Math.min(0.5, (0.5 * (v - 50)) / 50));
  return (
    <Card title={t('sat_title')} className="mb-0" tip={v === undefined ? t('sat_none') : partsTip(v)}>
      {v === undefined ? (
        <p className="text-muted m-0" data-testid="sat-none">{t('sat_none')}</p>
      ) : (
        <div data-testid="sat-card">
          <div className="flex items-center gap-3">
            <b className={'num text-[22px] ' + TEXT[tone(v)]}>{v}</b>
            <span className="num text-muted">/ 100</span>
            <Bar frac={v / 100} tone={v >= 60 ? undefined : 'orange'} />
          </div>
          <div className="num text-[11px] text-muted mt-1">{t('sat_word', { x: (word >= 0 ? '+' : '') + word.toFixed(2) })}</div>
          <div className="mt-1 opacity-90"><Spark data={hist} color="#7bd88f" h={26} /></div>
        </div>
      )}
    </Card>
  );
}
