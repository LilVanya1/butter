import { useRef } from 'react';
import { t } from '../../i18n/t';
import type { DieModel, placeDie } from '../../sim/design/floorplan/layout';

type Layout = ReturnType<typeof placeDie>;
export type MapMode = 'blocks' | 'links' | 'heat';

const tones: Record<string, string> = {
  ALU: '#245878', CTRL: '#445471', REG: '#326260', OOO: '#70495c', SIMD: '#64507e',
  FPU: '#92573a', GPU: '#476941', NPU: '#6c467c', L1: '#296c64', L2: '#256058', L3: '#204f4c',
};

export function blockTitle(id: string) {
  if (id.startsWith('L')) return t('fp_cache') + ' ' + id;
  return t('fp_' + id.replace(/\d+$/, '')) + (id.startsWith('ALU') && id.length > 3 ? ' ' + id.slice(3) : '');
}

export function blockTone(id: string, value: number, heat: boolean) {
  if (heat) return value > 0.9 ? '#b34331' : value > 0.75 ? '#9a582b' : value > 0.55 ? '#796133' : value > 0.35 ? '#365875' : '#203e5b';
  return tones[id.startsWith('ALU') ? 'ALU' : id];
}

// Keep the centre clear for labels. Repeated banks identify storage and parallel lanes.
function Detail({ id, w, h }: { id: string; w: number; h: number }) {
  if (w < 28 || h < 32) return null;
  const bank = id.startsWith('L') || id === 'REG';
  const parallel = id.startsWith('ALU') || id === 'SIMD' || id === 'GPU';
  const n = Math.max(2, Math.floor((w - 12) / (bank ? 7 : 15)));
  const step = (w - 12) / n;
  const depth = Math.max(3, (h - (h > 64 ? 48 : 24)) / 2 - 6);
  return <g fill="#071624" opacity="0.32">
    {[0, 1].map(side => <g key={side} transform={side ? `translate(${w} ${h}) rotate(180)` : undefined}>
      {Array.from({ length: n }, (_, i) => {
        const x = 6 + step * i;
        if (bank) return <rect key={i} x={x} y={6} width={step - 1} height={depth}/>;
        if (parallel) return <path key={i} d={`M${x} 6 h${step - 2} v${depth * 0.6} h-${step * 0.3} v${depth * 0.4} H${x}Z`}/>;
        const len = depth * (i % 3 === 0 ? 0.6 : 1);
        return <path key={i} d={`M${x} 6 v${len} h${step * 0.6} V6`} stroke="#071624" fill="none" strokeWidth="2"/>;
      })}
    </g>)}
  </g>;
}

export function DieMap({ model, layout, mode, selected, pick, swap }: {
  model: DieModel; layout: Layout; mode: MapMode; selected: string;
  pick: (id: string) => void; swap?: (a: string, b: string) => void;
}) {
  const drag = useRef('');
  const scale = Math.min(496 / layout.width, 336 / layout.height);
  const w = layout.width * scale, h = layout.height * scale;
  const boxes = layout.blocks.map(b => ({
    id: b.id, x: b.x * scale, y: b.y * scale, width: b.width * scale, height: b.height * scale,
    cx: (b.x + b.width / 2) * scale, cy: (b.y + b.height / 2) * scale,
    heat: layout.metrics.hotspots.get(b.id)!,
  }));
  const edges = model.links.filter(l => !selected || l.from === selected || l.to === selected);
  const linked = new Set(edges.flatMap(l => [l.from, l.to]));
  return (
    <svg viewBox="0 0 520 360" className="w-full h-full touch-none select-none" data-testid="die-map"
      aria-label={t('fp_title')} role="group"
      onPointerCancel={() => { drag.current = ''; }}
      onPointerUp={e => {
        const from = drag.current;
        drag.current = '';
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-macro]');
        const to = hit?.getAttribute('data-macro');
        if (!from || !to || !hit || !e.currentTarget.contains(hit)) return;
        if (from !== to && swap) swap(from, to);
        else pick(to);
      }}>
      <g transform={`translate(${(520 - w) / 2} ${(360 - h) / 2})`}>
        <rect x={-6} y={-6} width={w + 12} height={h + 12} fill="#101c27" stroke="#718696" />
        <rect x={-3} y={-3} width={w + 6} height={h + 6} fill="none" stroke="#c7ab73" strokeDasharray="5 6" strokeWidth="2" />
        {boxes.map(b => {
          const active = selected === b.id;
          const color = blockTone(b.id, b.heat / layout.metrics.heat, mode === 'heat');
          const label = mode === 'heat' ? b.heat.toFixed(2) : blockTitle(b.id);
          const title = b.id + ' · ' + blockTitle(b.id);
          return <g key={b.id} data-macro={b.id} role="button" aria-label={title} aria-pressed={active}
            className="cursor-pointer outline-none group" tabIndex={0}
            opacity={mode === 'links' && selected && !linked.has(b.id) ? 0.4 : 1}
            onPointerDown={e => { if (e.button === 0) drag.current = b.id; }}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(b.id); }
            }}>
            <title>{title}</title>
            <rect x={b.x} y={b.y} width={b.width} height={b.height} fill={color} stroke="#09131c" strokeWidth="2" />
            {mode === 'blocks' && <g transform={`translate(${b.x} ${b.y})`}><Detail id={b.id} w={b.width} h={b.height}/></g>}
            <rect x={b.x + 2} y={b.y + 2} width={Math.max(0, b.width - 4)} height={Math.max(0, b.height - 4)}
              fill="none" stroke={active ? '#ffffff' : '#ffffff28'} strokeWidth={active ? 2 : 1}
              className="group-hover:stroke-white group-focus-visible:stroke-white" />
            {mode !== 'links' && b.width > 33 && b.height > 18 && <text x={b.cx} y={b.cy + 4}
              fill="#f1f7fe" fontSize={b.width > 85 && b.height > 55 ? 14 : 10} fontWeight="bold" textAnchor="middle">{b.id}</text>}
            {mode !== 'links' && b.height > 64 && b.width > label.length * 6.8 + 14 &&
              <text x={b.cx} y={b.cy + 21} fill="#e1ecf5" textAnchor="middle" fontSize="11">{label}</text>}
          </g>;
        })}
        {mode === 'links' && edges.map(l => {
          const a = boxes.find(b => b.id === l.from)!, b = boxes.find(b => b.id === l.to)!;
          return <g key={l.from + '-' + l.to} pointerEvents="none">
            <path d={`M${a.cx} ${a.cy} H${b.cx} V${b.cy}`} fill="none" stroke="#ffda91" strokeWidth={0.6 + l.weight * 0.65} />
            {[a,b].map(p => <circle key={p.id} cx={p.cx} cy={p.cy} r={3.5} fill="#ffe4ae" stroke="#523c1e" />)}
          </g>;
        })}
        {mode === 'links' && boxes.map(b => b.width > 33 && b.height > 18 && <text key={b.id}
          x={b.cx} y={b.y + 14} textAnchor="middle" pointerEvents="none" paintOrder="stroke"
          fill="white" stroke="#162335" strokeWidth="3" fontSize="11" fontWeight="bold">{b.id}</text>)}
      </g>
    </svg>
  );
}
