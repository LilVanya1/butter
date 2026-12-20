import { degrees, temperatureColor } from './Thermal';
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
  if (heat) return temperatureColor(value);
  return tones[id.startsWith('ALU') ? 'ALU' : id];
}

export function DieMap({ lens, relative, temperature, model, layout, mode, selected, pick, swap, labels, hover, highlight }: {
  lens: boolean; relative: (id: string) => number;
  temperature: (id: string) => number;
  model: DieModel; layout: Layout; mode: MapMode; selected: string;
  labels: boolean; hover: string; highlight: (id: string) => void;
  pick: (id: string) => void; swap?: (a: string, b: string) => void;
}) {
  const prefix = useId();
  const glass = useRef<SVGGElement>(null);
  const detail = useRef<SVGUseElement>(null);
  const drag = useRef('');
  const scale = Math.min(404 / layout.width, 384 / layout.height);
  const w = layout.width * scale, h = layout.height * scale;
  const boxes = layout.blocks.map(b => ({
    id: b.id, x: b.x * scale, y: b.y * scale, width: b.width * scale, height: b.height * scale,
    cx: (b.x + b.width / 2) * scale, cy: (b.y + b.height / 2) * scale,
    temp: temperature(b.id),
  }));
  const edges = model.links.filter(l => !selected || l.from === selected || l.to === selected);
  const linked = new Set(edges.flatMap(l => [l.from, l.to]));
  return (
    <svg viewBox="0 0 440 420" className="w-full h-full touch-none select-none" data-testid="die-map"
      aria-label={t('fp_title')} role="group"
      onPointerMove={e => {
        if (!glass.current || !detail.current) return;
        const matrix = e.currentTarget.getScreenCTM();
        if (!matrix) return;
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
        glass.current.setAttribute('transform', `translate(${p.x} ${p.y})`);
        detail.current.setAttribute('transform', `scale(3) translate(${-p.x} ${-p.y})`);
      }}
      onPointerLeave={() => glass.current?.setAttribute('transform', 'translate(-500 -500)')}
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
      <g id={prefix + 'die'}>
      <g transform={`translate(${(440 - w) / 2} ${(420 - h) / 2})`}>
        <Frame prefix={prefix} w={w} h={h} />
        {boxes.map(b => {
          const active = selected === b.id;
          const color = blockTone(b.id, relative(b.id), mode === 'heat');
          const label = mode === 'heat' ? b.temp.toFixed(b.width >= 52 ? 1 : 0) + '°' : b.id;
          const width = mode === 'heat' ? 8 + label.length * 7.5 : 13 + 8.5 * label.length;
          const title = b.id + ' · ' + blockTitle(b.id) + ' · ≈ ' + degrees(b.temp);
          return <g key={b.id} data-macro={b.id} role="button" aria-label={title} aria-pressed={active}
            className="cursor-pointer outline-none group" tabIndex={0}
            opacity={mode === 'links' && selected && !linked.has(b.id) ? 0.4 : 1}
            onFocus={() => highlight(b.id)} onBlur={() => highlight('')}
            onPointerEnter={() => highlight(b.id)} onPointerLeave={() => highlight('')}
            onPointerDown={e => { if (e.button === 0) drag.current = b.id; }}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(b.id); }
            }}>
            <title>{title}</title>
            <rect x={b.x} y={b.y} width={b.width} height={b.height} fill={color} stroke="#09131c" strokeWidth="1.5" />
            {mode === 'heat' && <rect x={b.x} y={b.y} width={b.width} height={b.height} fill={`url(#${prefix}heat)`}/>}
            <g opacity={mode === 'links' ? .22 : mode === 'heat' ? .14 : 1} transform={`translate(${b.x} ${b.y})`}><Surface prefix={prefix} id={b.id} w={b.width} h={b.height}/></g>
            {mode === 'links' && <rect x={b.x} y={b.y} width={b.width} height={b.height} fill="#071624" opacity=".6"/>}
            <rect x={b.x + 2} y={b.y + 2} width={Math.max(0, b.width - 4)} height={Math.max(0, b.height - 4)}
              fill="none" stroke={active ? '#fff' : hover === b.id ? '#61ffda' : 'transparent'} strokeWidth={3}
              className="group-hover:stroke-white group-focus-visible:stroke-white" />
            {mode === 'heat' && labels && b.height > 64 && b.width > 44 &&
              <text pointerEvents="none" x={b.cx} y={b.cy-18} textAnchor="middle" fill="white" paintOrder="stroke"
                stroke="#101822" strokeWidth="2" fontSize="12" fontWeight="600">{b.id}</text>}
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
      </g>
      {lens && <g ref={glass} transform="translate(-500 -500)" pointerEvents="none" aria-hidden="true" data-testid="die-glass">
        <clipPath id={prefix + 'clip'}><circle r="72"/></clipPath>
        <circle r="74" fill="#080f18" stroke="#05080d" strokeWidth="5"/>
        <g clipPath={`url(#${prefix}clip)`}>
          <use ref={detail} href={'#' + prefix + 'die'}/>
        </g>
        <circle r="73" fill="none" stroke="#a1c8cc" strokeWidth="2"/>
        <path d="M-73 0h12M73 0h-12M0 -73v12M0 73v-12" stroke="white" strokeWidth="2"/>
      </g>}
    </svg>
  );
}
