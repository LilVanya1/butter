export type MapMode = 'blocks' | 'links' | 'heat';

// Single-stroke symbols on a 32-unit grid, shared by every size of a macro.
const symbols: Record<string, string> = {
  ALU: 'M8 1V7M24 1V7M2 7H11L16 13L21 7H30L22 24H10ZM16 24V31',
  CTRL: 'M10 2H22V10H10ZM16 10V16M7 22V16H25V22M2 22H12V30H2ZM20 22H30V30H20Z',
  REG: 'M3 4H29V10H3ZM3 13H29V19H3ZM3 22H29V28H3ZM9 4V10M9 13V19M9 22V28',
  OOO: 'M2 7H9L22 25H30M25 20L30 25L25 30M2 25H9L13 19M19 13L23 7H30M25 2L30 7L25 12',
  SIMD: 'M4 13V7H28V13M16 1V13M10 13V7M22 13V7M2 16H6V29H2ZM10 16H14V29H10ZM18 16H22V29H18ZM26 16H30V29H26Z',
  FPU: 'M3 10H15M9 4V16M18 10H29M3 21L12 30M12 21L3 30M18 25H29M23 20H24M23 30H24',
  GPU: 'M3 3H29V29H3ZM3 12H29M3 20H29M12 3V29M20 3V29',
  NPU: 'M3 8L16 2L29 8V24L16 30L3 24ZM3 8L16 15L29 8M16 15V30M3 16L16 23L29 16',
  cache: 'M2 9L16 2L30 9L16 16ZM2 16L16 23L30 16M2 23L16 30L30 23',
};

type Props = {
  id: string; width: number; height: number; area: number; temp: number;
  mode: MapMode; color: string; title: string;
};

export function BlockLabel({ id, width, height, area, temp, mode, color, title }: Props) {
  const thermal = mode === 'heat';
  const big = width >= 120 && height >= 130;
  const room = width - 8;
  const maxSize = Math.min(big ? 20 : 14, room / (id.length * .76), height / 1.6);
  if (maxSize < 9) return null;
  const detail = mode === 'links' ? title : area.toFixed(2) + ' mm²';
  const value = temp.toFixed(width >= (temp >= 100 ? 48 : 41) ? 1 : 0) + '°';
  const sub = thermal ? value + (width >= 85 ? 'C' : '') : detail;
  const subSize = thermal ? Math.min(big ? 23 : 15, room / (sub.length * .61)) : big ? 13 : 11;
  const stacked = height >= (thermal ? 40 : 50) && subSize >= 9 &&
    (thermal || room >= sub.length * subSize * (mode === 'links' ? .72 : .6));
  const inlineSize = room / (id.length * .76 + .4 + value.length * .61);
  const inline = thermal && !stacked && inlineSize >= 9;
  const size = inline ? Math.min(maxSize, inlineSize) : maxSize;
  const mark = mode === 'blocks' && height >= 94 && width >= 58;
  const icon = big ? 38 : 25;
  const gap = big ? 9 : 6;
  const y = ((mark ? icon + gap : 0) - (stacked ? subSize + gap : 0)) / 2;
  const key = id.startsWith('L') ? 'cache' : id.replace(/\d+$/, '');
  return <g pointerEvents="none" textAnchor="middle" dominantBaseline="central"
    fontFamily="Segoe UI, system-ui, sans-serif" textRendering="geometricPrecision" fill={thermal ? color : '#f0f5fc'}>
    {mark && <path transform={`translate(${-icon/2} ${y-size/2-gap-icon}) scale(${icon/32})`}
      d={symbols[key]} fill="none" stroke={color} strokeLinejoin="round" strokeWidth="1.8"/>}
    <text y={y} fontSize={size} fontWeight="650">{inline ? id + ' ' + value : id}</text>
    {stacked && <text y={y + (size + subSize) / 2 + gap} fontSize={subSize}
      fontWeight={thermal ? 650 : 500} fill={thermal ? color : '#cddbe7'}>{sub}</text>}
  </g>;
}
