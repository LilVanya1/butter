import { degrees, temperatureColor } from './Thermal';
import { Frame, SiliconDefs, Surface } from './Silicon';
import { useId, useMemo, useRef } from 'react';
import { routeDie } from './routing';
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

export function DieMap({ nm, lens, relative, temperature, model, layout, mode, selected, pick, swap, labels, hover, highlight }: {
  nm: number;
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
    temp: temperature(b.id),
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
      <SiliconDefs prefix={prefix} nm={nm} />
      <g id={prefix + 'die'}>
      <g transform={`translate(${(440 - w) / 2} ${(420 - h) / 2})`}>
        <Frame prefix={prefix} w={w} h={h} nm={nm} />
        {wiring && <rect width={w} height={h} fill="#07111c"/>}
        {boxes.map(b => {
          const active = selected === b.id;
          const color = blockTone(b.id, relative(b.id), mode === 'heat');
          const thermal = mode === 'heat';
          const showName = thermal && b.height >= 43 && b.width >= b.id.length * 7 + 7;
          const value = b.temp.toFixed(b.width >= (b.temp >= 100 ? 48 : 41) ? 1 : 0) + '°';
          const inline = thermal && !showName && b.width >= (b.id.length + value.length + 1) * 7 + 9;
          const label = !thermal ? b.id : inline ? b.id + ' ' + value : value;
          const unit = thermal && !inline ? .61 : .7;
          const font = Math.min(13, (b.width - 9) / (unit * label.length));
          const width = Math.min(b.width - 4, Math.ceil(label.length * unit * font) + 10);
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
            {wiring ? <g transform={`translate(${b.x} ${b.y})`} pointerEvents="none">
              <rect width={b.width} height={b.height} fill="#061321" fillOpacity=".64" stroke={color} strokeWidth="1.5"/>
              {b.width > 68 && b.height > 54 && <g opacity=".24">
                <Surface prefix={prefix} id={b.id} w={b.width} h={b.height}/>
              </g>}
            </g> :
              <g opacity={thermal ? .12 : 1} transform={`translate(${b.x} ${b.y})`}><Surface prefix={prefix} id={b.id} w={b.width} h={b.height}/></g>}
            <rect x={b.x + 2} y={b.y + 2} width={Math.max(0, b.width - 4)} height={Math.max(0, b.height - 4)}
              fill="none" stroke={active ? '#fff' : hover === b.id ? '#61ffda' : 'transparent'} strokeWidth={3}
              className="group-hover:stroke-white group-focus-visible:stroke-white" />
            {labels && !wiring && font >= 10 && b.height >= 22 &&
              <g pointerEvents="none" textAnchor="middle" transform={`translate(${b.cx} ${b.cy + (showName ? 8 : 0)})`}>
                {showName && <text y="-15" fill="white" paintOrder="stroke" stroke="#101822" strokeWidth="2.5"
                  fontSize="11" fontWeight="600">{b.id}</text>}
                <rect x={-width/2} y="-10" width={width} height="20" rx="2" fill={active ? '#f8fafc' : '#07101cef'}/>
                <text y={font*.33} fontSize={font} fontWeight="600" fill={active ? '#111827' : 'white'}>{label}</text>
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
        {labels && wiring && boxes.map(b => {
          const title = blockTitle(b.id);
          const full = b.width > 30 + title.length * 8 && b.height > 76;
          const textured = b.width > 68 && b.height > 54;
          const size = Math.min(full ? 16 : 13, (b.width-4)/(b.id.length*.72));
          const width = full ? 18 + title.length * 8 : 18 + size * .72 * b.id.length;
          return <g key={b.id} transform={`translate(${b.cx} ${b.cy})`} pointerEvents="none"
            fill="white" textAnchor="middle">
            {textured && <rect x={-width/2} y={full ? -23 : -11} width={width} height={full ? 46 : 22}
              fill="#081423" fillOpacity=".93" rx="2"/>}
            <text y={full ? -6 : 0} dominantBaseline="central" fontSize={size} fontWeight="600">{b.id}</text>
            {full && <text y="15" fontSize="12" fill="#c6d9e7">{title}</text>}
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
