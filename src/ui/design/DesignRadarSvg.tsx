import { useState } from 'react';
import { activeSegments } from '../../data/segments';
import { getLang } from '../../i18n/lang';
import { segName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { chipRadarAxes, gameYf } from '../../sim';
import type { SegmentId } from '../../types/ids';
import type { DesignCtx } from './context';

const CX = 110;
const CY = 92;
const R = 64;

function poly(vals: readonly number[]): string {
  return vals
    .map((v, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
      const r = (R * v) / 100;
      return `${(CX + r * Math.cos(a)).toFixed(1)},${(CY + r * Math.sin(a)).toFixed(1)}`;
    })
    .join(' ');
}

function vertex(idx: number, scale: number): [number, number] {
  const a = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
  return [CX + R * scale * Math.cos(a), CY + R * scale * Math.sin(a)];
}

export function DesignRadarSvg({ c }: { c: DesignCtx }) {
  const { S, spec, e } = c;
  const yf = gameYf(S);
  const segs = activeSegments(yf);
  const [segId, setSegId] = useState<SegmentId>(e.segment);
  const activeSeg = segs.some((s) => s.id === segId) ? segId : e.segment;
  const radar = chipRadarAxes(S, spec, e, activeSeg, yf);
  const lang = getLang();
  void lang;

  return (
    <div className="mt-2 pt-2 border-t border-line/50" data-testid="design-radar">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
        <span className="text-xs font-semibold text-accent">{t('rad_title')}</span>
        <div className="flex items-center gap-2 text-xs">
          <select className="field" aria-label={t('rad_title')} data-testid="radar-seg" value={activeSeg} onChange={(ev) => setSegId(ev.target.value as SegmentId)}>
            {segs.map((s) => <option key={s.id} value={s.id}>{segName(s.id)}</option>)}
          </select>
          <b className={radar.fitScore >= 75 ? 'text-good' : radar.fitScore >= 55 ? 'text-warn' : 'text-bad'}>
            {t('rad_fit', { p: radar.fitScore })}
          </b>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <svg viewBox="0 0 220 185" className="w-[220px] h-[185px] shrink-0">
          {[33, 66, 100].map((lv) => (
            <polygon key={lv} points={poly([lv, lv, lv, lv, lv, lv])} fill="none" stroke="#2c3648" strokeWidth="1" />
          ))}
          {radar.labels.map((_, i) => {
            const [x, y] = vertex(i, 1);
            return <line key={i} x1={CX} y1={CY} x2={x} y2={y} stroke="#2c3648" strokeWidth="1" />;
          })}
          <polygon points={poly(radar.target)} fill="rgba(143,208,255,0.12)" stroke="#8fd0ff" strokeDasharray="3,2" strokeWidth="1.2" />
          <polygon points={poly(radar.chip)} fill="rgba(34,195,166,0.28)" stroke="#22c3a6" strokeWidth="2" />
          {radar.labels.map((lb, i) => {
            const [x, y] = vertex(i, 1.24);
            return (
              <text key={lb} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill="#a8b3c7" fontSize="9">
                {t('ax_' + lb)}
              </text>
            );
          })}
        </svg>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
          {radar.labels.map((lb, i) => (
            <div key={lb}>
              <span className="text-muted">{t('ax_' + lb)}:</span> <b>{radar.chip[i]}</b>
              <span className="text-muted text-[10px]"> / {radar.target[i]}</span>
            </div>
          ))}
          <div className="col-span-2 text-[10px] text-muted mt-1">{t('rad_legend')}</div>
        </div>
      </div>
    </div>
  );
}
