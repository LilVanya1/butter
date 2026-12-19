// 0.0.3b research window: the tech tree as a graph — branches as lanes, history on the x axis, dependency curves,
// a «today» line with the ahead-of-history zone (HoI4-style penalty) to its right.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { aheadCost, aheadTime } from '../../data/research';
import { getLang } from '../../i18n/lang';
import { techName } from '../../i18n/names';
import { t } from '../../i18n/t';
import { fmtMoney, yearFrac } from '../../sim';
import type { TechCat } from '../../types/ids';
import type { GameState } from '../../types/state';
import { ancestors, ERAS, type Layout, NODE_H, NODE_W, TOP } from './layout';
import { type NodeView, nodeView, STATE_STYLE } from './nodeState';

const LANE_COLORS: Record<TechCat, string> = {
  node: '#22c3a6', trans: '#4ea1ff', pkg: '#f5b942', arch: '#a78bfa', mem: '#ff7eb6', feat: '#7ee0ff', proc: '#9ad46b',
};

function short(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

export function TechTree({ S, L, sel, onSelect, onToggleLane, onAct }: {
  S: GameState; L: Layout; sel: string | null; onSelect: (k: string) => void; onToggleLane: (c: TechCat) => void; onAct: (k: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [sx, setSx] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const yf = yearFrac(S.day);
  const todayX = L.xOf(yf);
  useEffect(() => {
    const el = ref.current;
    if (el) { el.scrollLeft = Math.max(0, todayX - el.clientWidth * 0.45); setSx(el.scrollLeft); }
    // only on mount / zoom change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L.ppy]);
  const views = new Map<string, NodeView>();
  L.nodes.forEach((n, k) => views.set(k, nodeView(S, n.cat, n.id)));
  const focus = hover || sel;
  const chain = useMemo(() => (focus ? ancestors(L, focus) : null), [L, focus]);
  const en = getLang() === 'en';
  const years: number[] = [];
  for (let y = 1971; y <= 2030; y++) years.push(y);

  const edgePath = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = b.x, y2 = b.y + NODE_H / 2;
    const dx = Math.max(30, Math.abs(x2 - x1) * 0.5);
    return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
  };

  return (
    <div ref={ref} data-testid="tech-tree" tabIndex={0} role="region" aria-label={t('tab_research')} className="tree-scroll relative overflow-auto rounded-[10px] border border-line bg-[#0d131e]" style={{ maxHeight: 'calc(100vh - 260px)', minHeight: 420 }} onScroll={(e) => setSx((e.target as HTMLDivElement).scrollLeft)}>
      <svg width={L.width} height={L.height} className="block select-none" role="img" aria-label={t('rw_tree')}>
        <defs>
          <linearGradient id="aheadZone" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#ff6a3d" stopOpacity="0.04" />
            <stop offset="0.5" stopColor="#ff4d3d" stopOpacity="0.12" />
            <stop offset="1" stopColor="#ff2d55" stopOpacity="0.2" />
          </linearGradient>
          <filter id="glow" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#5d6f8f" /></marker>
          <marker id="arrHi" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#22c3a6" /></marker>
        </defs>
        {/* eras */}
        {ERAS.map((e, i) => (
          <g key={e.from}>
            <rect x={L.xOf(e.from)} y={0} width={L.xOf(e.to) - L.xOf(e.from)} height={L.height} fill={i % 2 ? '#0f1724' : '#0c121c'} />
            <text x={L.xOf(e.from) + 8} y={16} fill="#5f7090" fontSize={11} fontWeight={600} letterSpacing={0.5}>{(en ? e.en : e.ru).toUpperCase()}</text>
          </g>
        ))}
        {/* year axis */}
        {years.map((y) => (
          <g key={y}>
            <line x1={L.xOf(y)} x2={L.xOf(y)} y1={24} y2={L.height} stroke={y % 5 ? '#141d2c' : '#1b2638'} />
            {(y % (L.ppy < 50 ? 5 : 2) === 0 || y === 1971) ? <text x={L.xOf(y) + 3} y={36} fill="#55657f" fontSize={10}>{y}</text> : null}
          </g>
        ))}
        {/* ahead-of-history zone */}
        <rect x={todayX} y={24} width={Math.max(0, L.xOf(yf + 6) - todayX)} height={L.height - 24} fill="url(#aheadZone)" />
        {[1, 2, 3, 4, 5].map((a) => (
          <text key={a} x={L.xOf(yf + a) - 4} y={L.height - 6} fill="#ff8a6a" fillOpacity={0.55 + a * 0.08} fontSize={10} textAnchor="end">
            +{a}{en ? 'y' : 'г'}: ×{aheadTime(a).toFixed(1)} {en ? 'time' : 'срок'}, ×{Math.round(aheadCost(a))} $
          </text>
        ))}
        {/* lanes */}
        {L.lanes.map((ln) => (
          <g key={ln.cat}>
            <line x1={0} x2={L.width} y1={ln.y} y2={ln.y} stroke="#223049" />
            <rect x={0} y={ln.y} width={L.width} height={ln.h} fill={LANE_COLORS[ln.cat]} fillOpacity={0.025} />
          </g>
        ))}
        {/* edges */}
        {L.edges.map((e, i) => {
          const a = L.nodes.get(e.from), b = L.nodes.get(e.to);
          if (!a || !b) return null;
          const hi = !!focus && (e.to === focus || (chain?.has(e.to) && chain?.has(e.from)) || e.from === focus);
          const doneA = views.get(e.from)?.inf.done;
          return (
            <path key={i} d={edgePath(a, b)} fill="none"
              stroke={hi ? '#22c3a6' : doneA ? '#3a5a52' : '#33415c'} strokeOpacity={focus && !hi ? 0.25 : 0.9}
              strokeWidth={hi ? 2.2 : 1.2} strokeDasharray={e.kind === 'cross' ? '4 4' : e.kind === 'any' ? '2 3' : undefined}
              markerEnd={hi ? 'url(#arrHi)' : 'url(#arr)'} />
          );
        })}
        {/* nodes */}
        {[...L.nodes.values()].map((n) => {
          const v = views.get(n.key)!;
          const st = STATE_STYLE[v.state];
          const isSel = sel === n.key;
          const dim = !!focus && focus !== n.key && !chain?.has(n.key) && !(L.deps.get(focus) || []).includes(n.key);
          const lane = L.lanes.find((l) => l.cat === n.cat)!;
          if (lane.collapsed) return <circle key={n.key} cx={n.x + 6} cy={n.y} r={4} fill={st.stroke} opacity={0.8} />;
          const q = v.inf.quote;
          const name = techName(n.cat, n.id);
          let sub = String(n.H);
          if (v.state === 'ahead') sub += ` · ×${q.costMult >= 10 ? Math.round(q.costMult) : q.costMult.toFixed(1)} $`;
          else if (v.state === 'avail') sub += q.late > 0.3 ? ` · −${Math.round((1 - q.costMult) * 100)}%` : ' · ' + fmtMoney(q.total);
          else if (v.state === 'active') sub += ` · ${Math.floor(v.frac * 100)}%`;
          else if (v.state === 'fresh') sub += ' · ' + t('rw_stage_' + v.stage);
          else if (v.state === 'queued') sub += ` · #${v.queuePos + 1}`;
          return (
            <g key={n.key} data-testid={'tech-' + n.cat + '-' + n.id} transform={`translate(${n.x},${n.y})`} opacity={dim ? 0.35 : v.state === 'locked' ? 0.7 : 1}
              className="cursor-pointer" onClick={() => onSelect(n.key)} onDoubleClick={() => onAct(n.key)}
              onMouseEnter={() => setHover(n.key)} onMouseLeave={() => setHover(null)}>
              <title>{name + ' — ' + n.H}</title>
              <rect width={NODE_W} height={NODE_H} rx={8} fill={st.fill} stroke={isSel ? '#ffffff' : st.stroke} strokeWidth={isSel ? 2.2 : 1.3}
                strokeDasharray={st.dash} filter={isSel || v.state === 'active' ? 'url(#glow)' : undefined} />
              <rect x={0} y={6} width={3} height={NODE_H - 12} rx={1.5} fill={LANE_COLORS[n.cat]} />
              <text x={10} y={17} fill={st.text} fontSize={11.5} fontWeight={600}>{short(name, 19)}</text>
              <text x={10} y={32} fill={v.state === 'ahead' ? '#ff9a6a' : v.state === 'avail' && q.late > 0.3 ? '#3ddc84' : '#8090a8'} fontSize={10}>{sub}</text>
              {v.state === 'active' ? (
                <g>
                  <rect x={8} y={NODE_H - 6} width={NODE_W - 16} height={3} rx={1.5} fill="#2b2450" />
                  <rect x={8} y={NODE_H - 6} width={(NODE_W - 16) * v.frac} height={3} rx={1.5} fill="#a78bfa" />
                </g>
              ) : null}
              {v.inf.licensable && v.state !== 'active' ? (
                <g transform={`translate(${NODE_W - 22},5)`}><rect width={17} height={12} rx={3} fill="#3a2f12" stroke="#f5b942" strokeWidth={0.8} /><text x={8.5} y={9} fontSize={8} fill="#f5b942" textAnchor="middle">L</text></g>
              ) : null}
              {v.state === 'done' ? <text x={NODE_W - 10} y={16} fontSize={11} fill="#3ddc84" textAnchor="end">✓</text> : null}
            </g>
          );
        })}
        {/* today */}
        <line x1={todayX} x2={todayX} y1={24} y2={L.height} stroke="#22c3a6" strokeWidth={1.5} strokeDasharray="3 3" />
        <TodayBadge todayX={todayX} y={TOP - 22} label={`${t('rw_today')} ${Math.floor(yf)}`} />
        {/* sticky lane labels */}
        {L.lanes.map((ln) => (
          <g key={'l' + ln.cat} transform={`translate(${sx + 6},${ln.y + 4})`} className="cursor-pointer" onClick={() => onToggleLane(ln.cat)}>
            <rect width={168} height={17} rx={8.5} fill="#0b111b" fillOpacity={0.92} stroke={LANE_COLORS[ln.cat]} strokeOpacity={0.7} />
            <circle cx={10} cy={8.5} r={4} fill={LANE_COLORS[ln.cat]} />
            <text x={20} y={12.5} fontSize={10.5} fill="#cfd9ea" fontWeight={600}>{(ln.collapsed ? '▸ ' : '▾ ') + short(t('cat_' + ln.cat), 22)}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function TodayBadge({ todayX, y, label }: { todayX: number; y: number; label: string }) {
  const txtRef = useRef<SVGTextElement>(null);
  const est = Math.max(60, Math.ceil(label.length * 6.5) + 16);
  const [w, setW] = useState(est);

  useLayoutEffect(() => {
    const el = txtRef.current;
    const measured = el && typeof el.getComputedTextLength === 'function' ? el.getComputedTextLength() : 0;
    setW(Math.max(60, Math.ceil(measured > 0 ? measured + 16 : label.length * 6.5 + 16)));
  }, [label]);

  const rectX = Math.max(8 - todayX, -w / 2);
  return (
    <g transform={`translate(${todayX},${y})`} data-testid="tech-today-badge">
      <rect data-testid="tech-today-rect" x={rectX} y={-3} width={w} height={19} rx={7} fill="#0f3b33" stroke="#22c3a6" />
      <text ref={txtRef} data-testid="tech-today-text" x={rectX + w / 2} y={10} fontSize={10.5} fill="#bff5ea" textAnchor="middle">{label}</text>
    </g>
  );
}
