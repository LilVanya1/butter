import { Frame, SiliconDefs, Surface } from './Silicon';
import { useId, useRef } from 'react';
import { t } from '../../i18n/t';
import type { DieModel, placeDie } from '../../sim/design/floorplan/layout';

type Layout = ReturnType<typeof placeDie>;
export type MapMode = 'blocks' | 'links' | 'heat';

const tones: Record<string, string> = {
  ALU: '#b37844', CTRL: '#525c90', REG: '#317e84', OOO: '#815271', SIMD: '#99724d',
  FPU: '#a94f3b', GPU: '#297774', NPU: '#834c73', L1: '#427497', L2: '#34658e', L3: '#324f82',
};

export function blockTitle(id: string) {
  if (id.startsWith('L')) return t('fp_cache') + ' ' + id;
  return t('fp_' + id.replace(/\d+$/, '')) + (id.startsWith('ALU') && id.length > 3 ? ' ' + id.slice(3) : '');
}

export function blockTone(id: string, value: number, heat: boolean) {
  if (heat) {
    const ramp = ['#142950', '#245582', '#398989', '#d2a84d', '#ed792f', '#df3d24', '#a51331'];
    const level = Math.min(6, Math.max(0, value * 6));
    const i = Math.floor(level);
    return `color-mix(in srgb, ${ramp[i]}, ${ramp[Math.min(6,i+1)]} ${100 * (level-i)}%)`;
  }
  return tones[id.startsWith('ALU') ? 'ALU' : id];
}

export function DieMap({ model, layout, mode, selected, pick, swap, labels, hover, highlight }: {
  model: DieModel; layout: Layout; mode: MapMode; selected: string;
  labels: boolean; hover: string; highlight: (id: string) => void;
  pick: (id: string) => void; swap?: (a: string, b: string) => void;
}) {
  const prefix = useId();
  const drag = useRef('');
  const scale = Math.min(404 / layout.width, 384 / layout.height);
  const w = layout.width * scale, h = layout.height * scale;
  const boxes = layout.blocks.map(b => ({
    id: b.id, x: b.x * scale, y: b.y * scale, width: b.width * scale, height: b.height * scale,
    cx: (b.x + b.width / 2) * scale, cy: (b.y + b.height / 2) * scale,
    heat: layout.metrics.hotspots.get(b.id)!,
  }));
  const edges = model.links.filter(l => !selected || l.from === selected || l.to === selected);
  const linked = new Set(edges.flatMap(l => [l.from, l.to]));
  return (
    <svg viewBox="0 0 440 420" className="w-full h-full touch-none select-none" data-testid="die-map"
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
      <SiliconDefs prefix={prefix} />
      <g transform={`translate(${(440 - w) / 2} ${(420 - h) / 2})`}>
        <Frame prefix={prefix} w={w} h={h} />
        {boxes.map(b => {
          const active = selected === b.id;
          const color = blockTone(b.id, b.heat / layout.metrics.heat, mode === 'heat');
          const label = mode === 'heat' ? b.heat.toFixed(2) : b.id;
          const width = 13 + 8.5 * label.length;
          const title = b.id + ' · ' + blockTitle(b.id);
          return <g key={b.id} data-macro={b.id} role="button" aria-label={title} aria-pressed={active}
            className="cursor-pointer outline-none group" tabIndex={0}
            opacity={mode === 'links' && selected && !linked.has(b.id) ? 0.4 : 1}
            onPointerEnter={() => highlight(b.id)} onPointerLeave={() => highlight('')}
            onPointerDown={e => { if (e.button === 0) drag.current = b.id; }}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(b.id); }
            }}>
            <title>{title}</title>
            <rect x={b.x} y={b.y} width={b.width} height={b.height} fill={color} stroke="#09131c" strokeWidth="1.5" />
            {mode === 'heat' && <rect x={b.x} y={b.y} width={b.width} height={b.height} fill={`url(#${prefix}heat)`}/>}
            {mode !== 'heat' && <g opacity={mode === 'links' ? .22 : 1} transform={`translate(${b.x} ${b.y})`}><Surface prefix={prefix} id={b.id} w={b.width} h={b.height}/></g>}
            {mode === 'links' && <rect x={b.x} y={b.y} width={b.width} height={b.height} fill="#071624" opacity=".6"/>}
            <rect x={b.x + 2} y={b.y + 2} width={Math.max(0, b.width - 4)} height={Math.max(0, b.height - 4)}
              fill="none" stroke={active ? '#fff' : hover === b.id ? '#61ffda' : 'transparent'} strokeWidth={3}
              className="group-hover:stroke-white group-focus-visible:stroke-white" />
            {labels && mode !== 'links' && b.width > width + 3 && b.height > 25 &&
              <g pointerEvents="none">
                <rect x={b.cx-width/2} y={b.cy-11} width={width} height="22" rx="2" fill={active ? '#f8fafc' : '#07101cef'}/>
                <text x={b.cx} y={b.cy+4.5} textAnchor="middle" fontSize="13" fontWeight="600" fill={active ? '#111827' : 'white'}>{label}</text>
              </g>}
          </g>;
        })}
        {mode === 'links' && edges.map((l, i) => {
          const a = boxes.find(b => b.id === l.from)!, b = boxes.find(b => b.id === l.to)!;
          const mid = a.cx + (b.cx - a.cx) * (.35 + (i % 5) * .075);
          const line = `M${a.cx} ${a.cy} H${mid} V${b.cy} H${b.cx}`;
          return <g key={l.from + '-' + l.to} pointerEvents="none">
            <path d={line} fill="none" stroke="#131a26" strokeWidth={2.2 + l.weight * .65}/>
            <path d={line} fill="none" stroke="#ffda91" strokeWidth={0.6 + l.weight * 0.65} />
            {[a,b].map(p => <circle key={p.id} cx={p.cx} cy={p.cy} r={3.5} fill="#ffe4ae" stroke="#523c1e" />)}
          </g>;
        })}
        {labels && mode === 'links' && boxes.map(b => b.width > 39 && b.height > 18 && <text key={b.id}
          x={b.cx} y={b.y + 14} textAnchor="middle" pointerEvents="none" paintOrder="stroke"
          fill="white" stroke="#162335" strokeWidth="3" fontSize="13" fontWeight="bold">{b.id}</text>)}
      </g>
    </svg>
  );
}
