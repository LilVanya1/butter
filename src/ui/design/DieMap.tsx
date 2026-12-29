import { degrees, temperatureColor } from './Thermal';
import { Frame, SiliconDefs, Surface } from './Silicon';
import { useId, useMemo, useRef } from 'react';
import { BlockLabel } from './BlockLabel';
import { routeDie } from './routing';
import { t } from '../../i18n/t';
import type { DieModel, placeDie } from '../../sim/design/floorplan/layout';

type Layout = ReturnType<typeof placeDie>;
export type MapMode = 'blocks' | 'links' | 'heat';

const tones: Record<string, string> = {
  ALU: '#f1b56c', CTRL: '#a6a4ff', REG: '#59d5c6', OOO: '#db94c6', SIMD: '#e5cc7e',
  FPU: '#f78f79', GPU: '#78cdae', NPU: '#d2a6f1', L1: '#89d8fa', L2: '#79b6ff', L3: '#8b9af5',
};

export function blockTitle(id: string) {
  if (id.startsWith('L')) return t('fp_cache') + ' ' + id;
  return t('fp_' + id.replace(/\d+$/, '')) + (id.startsWith('ALU') && id.length > 3 ? ' ' + id.slice(3) : '');
}

export function blockTone(id: string, value: number, heat: boolean) {
  if (heat) return temperatureColor(value);
  return tones[id.startsWith('ALU') ? 'ALU' : id];
}

export function DieMap({ nm, scope, lens, relative, temperature, model, layout, mode, selected, pick, swap, labels, hover, highlight }: {
  nm: number; scope: boolean;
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
  const order = layout.blocks.map(b => b.id).join('/');
  const wiring = useMemo(() => mode === 'links' ? routeDie(model, order.split('/')) : null, [mode, model, order]);
  const plane = wiring ?? layout;
  const scale = Math.min(404 / plane.width, 384 / plane.height);
  const w = plane.width * scale, h = plane.height * scale;
  const boxes = (wiring?.boxes ?? layout.blocks).map(b => ({
    id: b.id, x: b.x * scale, y: b.y * scale, width: b.width * scale, height: b.height * scale,
    cx: (b.x + b.width / 2) * scale, cy: (b.y + b.height / 2) * scale,
    temp: temperature(b.id), area: model.parts.find(part => part.id === b.id)!.area,
  }));
  const edges = wiring?.routes.filter(l => !selected || l.from === selected || l.to === selected) ?? [];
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
      {scope && <SiliconDefs prefix={prefix} nm={nm} />}
      <g id={prefix + 'die'}>
      <g transform={`translate(${(440 - w) / 2} ${(420 - h) / 2})`}>
        <Frame w={w} h={h} nm={nm} />
        {wiring && <rect width={w} height={h} fill="#07111c"/>}
        {boxes.map(b => {
          const active = selected === b.id;
          const thermal = mode === 'heat';
          const level = relative(b.id);
          const color = blockTone(b.id, level, thermal);
          const tint = wiring ? 16 : active || hover === b.id ? 40 : 25;
          const fill = thermal ? color : `color-mix(in srgb, ${color} ${tint}%, #0b1421)`;
          const ink = thermal ? level > .23 && level < .75 ? '#07111c' : '#fff' : color;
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
            <rect x={b.x} y={b.y} width={b.width} height={b.height} fill={fill} stroke="#080f18" strokeWidth="2"/>
            {scope && <g transform={`translate(${b.x} ${b.y})`}>
              <Surface prefix={prefix} id={b.id} w={b.width} h={b.height}/>
            </g>}
            {!scope && <rect x={b.x + 2} y={b.y + 2} width={Math.max(0, b.width - 4)} height={Math.max(0, b.height - 4)}
              fill="none" stroke={active ? '#fff' : hover === b.id ? '#61ffda' : thermal ? 'none' : color}
              strokeOpacity={active || hover === b.id ? 1 : .55} strokeWidth={active ? 3 : 1}
              className="group-hover:stroke-white group-focus-visible:stroke-white group-focus-visible:stroke-2" />}
            {labels && <g transform={`translate(${b.cx} ${b.cy})`}>
              <BlockLabel {...b} mode={mode} color={ink} title={blockTitle(b.id)}/>
            </g>}
          </g>;
        })}
        {edges.map(({ from, to, weight, points }) => {
          const net = from + '-' + to;
          const line = 'M' + points.map(p => p.x * scale + ' ' + p.y * scale).join('L');
          const ink = selected ? '#83ffe3' : weight >= 3 ? '#ffcf83' : '#89c9f5';
          const width = Math.min(scale * .55, .8 + weight * .36);
          return <g key={net} data-net={net} pointerEvents="none" fill="none">
            <path d={line} stroke="#07111c" strokeWidth={width + 1.6}/>
            <path d={line} stroke={ink} strokeWidth={width}/>
            {points.map(({ x, y }, i) => i === 0 || i === points.length - 1
              ? <rect key={x+'-'+y} x={x*scale-1.7} y={y*scale-1.7} width="3.4" height="3.4" fill={ink}/>
              : <circle key={x+'-'+y} cx={x*scale} cy={y*scale} r="1.4" stroke={ink} strokeWidth="1" fill="#07111c"/>)}
          </g>;
        })}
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
