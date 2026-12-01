// 0.0.3b: chronology view of the research window — your research runs against history, one row per technology.
// Grey: from the historical date H to the first real chip; your bar: start → finish (green — ahead of H,
// blue — on time, amber — late; violet — still running). Click a row to open it in the detail panel.
import { useEffect, useMemo, useRef, useState } from 'react';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { gameYf, TECH_CATS, TECH_LISTS, techKey, techQuote, yearFrac } from '../../sim';
import type { TechCat } from '../../types/ids';
import type { GameState } from '../../types/state';

const ROW = 15;
const LABEL = 150;
const Y0 = 1970;

interface Row { key: string; cat: TechCat; id: string; H: number; ship: number; s?: number; e?: number; active?: boolean; lic?: boolean }

export function Chronology({ S, sel, onSelect }: { S: GameState; sel: string | null; onSelect: (k: string) => void }) {
  const [all, setAll] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(900);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setW(Math.max(560, el.clientWidth - 24)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const now = gameYf(S);
  const R = S.rnd;
  const rows = useMemo(() => {
    const out: Row[] = [];
    TECH_CATS.forEach((cat) => TECH_LISTS[cat].forEach((it) => {
      const key = techKey(cat, it.id);
      const q = techQuote(cat, it.id, now);
      const job = S.researching.find((j) => j.cat === cat && j.id === it.id);
      const done = R?.done[key];
      const st = R?.started?.[key];
      const lic = !!R?.royalties.some((r) => r.key === key);
      const r: Row = { key, cat, id: it.id, H: q.H, ship: q.ship };
      if (job) { r.s = yearFrac(job.started ?? S.day); r.e = now; r.active = true; }
      else if (done !== undefined) { r.e = yearFrac(done); r.s = st !== undefined ? yearFrac(st) : undefined; r.lic = lic; }
      if (all || r.e !== undefined) out.push(r);
    }));
    return out.sort((a, b) => a.H - b.H);
  }, [S, R, now, all]);
  const y1 = Math.max(2030, Math.ceil(now) + 1);
  const ppy = (W - LABEL - 12) / (y1 - Y0);
  const px = (y: number) => LABEL + (y - Y0) * ppy;
  const H = rows.length * ROW + 24;
  let ahead = 0, late = 0, onTime = 0;
  rows.forEach((r) => { if (r.e === undefined || r.active) return; const d = r.e - r.H; if (d < -0.25) ahead++; else if (d > 1.5) late++; else onTime++; });
  return (
    <div ref={box} className="card overflow-x-auto" data-testid="chronology">
      <div className="flex flex-wrap gap-3 items-center text-[11px] mb-1.5">
        <span className="text-muted">{t('rw_chronoHint')}</span>
        <span className="text-good">▮ {t('rw_chAhead', { n: ahead })}</span>
        <span className="text-blue">▮ {t('rw_chOnTime', { n: onTime })}</span>
        <span className="text-warn">▮ {t('rw_chLate', { n: late })}</span>
        <label className="ml-auto flex gap-1 items-center"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />{t('rw_chAll')}</label>
      </div>
      <svg width={W} height={H} className="block font-mono text-[10px]">
        {Array.from({ length: Math.floor((y1 - Y0) / 5) + 1 }, (_, i) => Y0 + i * 5).map((y) => (
          <g key={y}>
            <line x1={px(y)} x2={px(y)} y1={14} y2={H} stroke="#233047" strokeWidth={y % 10 ? 0.5 : 1} />
            <text x={px(y)} y={10} fill="#7d8aa3" textAnchor="middle">{y}</text>
          </g>
        ))}
        <line x1={px(now)} x2={px(now)} y1={12} y2={H} stroke="#ff7eb6" strokeDasharray="3 2" />
        {rows.map((r, i) => {
          const y = 18 + i * ROW;
          const d = r.e !== undefined ? r.e - r.H : 0;
          const col = r.active ? '#b48cff' : d < -0.25 ? '#4be08c' : d > 1.5 ? '#ffc35a' : '#5ab8ff';
          return (
            <g key={r.key} className="cursor-pointer" onClick={() => onSelect(r.key)}>
              {sel === r.key ? <rect x={0} y={y - 2} width={W} height={ROW} fill="#1b2638" /> : null}
              <text x={LABEL - 6} y={y + 8} fill={sel === r.key ? '#fff' : '#aab4c6'} textAnchor="end">{trim(techName(r.cat, r.id))}</text>
              <rect x={px(r.H)} y={y + 3} width={Math.max(2, px(r.ship) - px(r.H))} height={5} rx={2} fill="#3a465c" />
              <line x1={px(r.H)} x2={px(r.H)} y1={y} y2={y + 11} stroke="#7d8aa3" />
              {r.e !== undefined && r.s !== undefined ? <rect x={px(r.s)} y={y + 1} width={Math.max(3, px(r.e) - px(r.s))} height={9} rx={3} fill={col} opacity={0.85} /> : null}
              {r.e !== undefined && !r.active ? <circle cx={px(r.e)} cy={y + 5.5} r={3} fill={col} stroke="#0b0f16" /> : null}
              {r.lic ? <text x={px(r.e!) + 5} y={y + 9} fill="#ffc35a">L</text> : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function trim(s: string) {
  return s.length > 22 ? s.slice(0, 21) + '…' : s;
}
