// 0.0.5b: one stroke-based 20px SVG icon set instead of emoji (emoji render as boxes on some Windows fonts).
const P: Record<string, string> = {
  overview: 'M3 3h6v6H3zM11 3h6v4h-6zM11 9h6v8h-6zM3 11h6v6H3z',
  news: 'M3 4h11v12H5a2 2 0 0 1-2-2zM14 7h3v7a2 2 0 0 1-2 2M6 7h5M6 10h5M6 13h3',
  research: 'M8 2h4M9 2v5l-5 9a1 1 0 0 0 1 1.5h10a1 1 0 0 0 1-1.5l-5-9V2M6.5 12h7',
  design: 'M6 6h8v8H6zM8 2v3M12 2v3M8 15v3M12 15v3M2 8h3M2 12h3M15 8h3M15 12h3M8.5 8.5h3v3h-3z',
  progress: 'M10 3a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM10 6v4l3 2',
  products: 'M3 6l7-3 7 3-7 3zM3 6v8l7 3 7-3V6M10 9v8',
  contracts: 'M5 2h7l4 4v12H5zM12 2v4h4M8 10h5M8 13h5M8 7h2',
  market: 'M3 17h14M4 14l4-5 3 3 5-7M13 5h3v3',
  marketing: 'M3 8v4h3l6 4V4L6 8zM15 7a4 4 0 0 1 0 6M6 12l1 5',
  factory: 'M2 17V9l4 3V9l4 3V9l4 3V4h3v13zM6 15h1M10 15h1M14 15h1',
  finance: 'M10 2a8 8 0 1 0 0 16a8 8 0 0 0 0-16zM12.5 7.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.2 0-2.2-.6-2.7-1.6M10 4.5v11',
  pause: 'M7 4v12M13 4v12',
  play: 'M6 4l10 6-10 6z',
  save: 'M4 3h10l3 3v11H4zM7 3v4h6V3M7 17v-5h7v5',
  folder: 'M2 5h6l2 2h8v9H2z',
  gear: 'M10 7a3 3 0 1 0 0 6a3 3 0 0 0 0-6zM10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4',
  exit: 'M8 3H4v14h4M13 6l4 4-4 4M17 10H8',
  alert: 'M10 3l8 14H2zM10 8v4M10 14.5v.5',
  check: 'M4 10l4 4 8-8',
  up: 'M10 16V4M5 9l5-5 5 5',
  down: 'M10 4v12M5 11l5 5 5-5',
  bolt: 'M11 2L4 11h5l-1 7 7-9h-5z',
  lock: 'M5 9h10v8H5zM7 9V6a3 3 0 0 1 6 0v3',
  trophy: 'M6 3h8v4a4 4 0 0 1-8 0zM6 5H3a3 3 0 0 0 3 3M14 5h3a3 3 0 0 1-3 3M10 11v3M7 17h6M8 14h4v3H8z',
  trash: 'M3 5h14M8 5V3h4v2M5 5l1 12h8l1-12M8.5 8v6M11.5 8v6',
  bulb: 'M7 14h6M8 17h4M10 2a5 5 0 0 0-3 9c.6.5 1 1.2 1 2h4c0-.8.4-1.5 1-2a5 5 0 0 0-3-9z',
  revise: 'M4 10a6 6 0 0 1 10.5-4M16 10a6 6 0 0 1-10.5 4M14 2v4h-4M6 18v-4h4',
  chevUp: 'M5 12l5-5 5 5',
  chevDown: 'M5 8l5 5 5-5',
  keyboard: 'M2 5h16v10H2zM5 8h1M8 8h1M11 8h1M14 8h1M5 11h1M14 11h1M8 11h4',
  stop: 'M5 5h10v10H5z',
  info: 'M10 2a8 8 0 1 0 0 16a8 8 0 0 0 0-16zM10 9v5M10 6v.5',
  temp: 'M8 3a2 2 0 0 1 4 0v8a4 4 0 1 1-4 0zM10 8v6',
  layers: 'M10 3l8 4-8 4-8-4zM2 11l8 4 8-4',
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 16, className = '' }: { name: IconName | string; size?: number; className?: string }) {
  const d = P[name];
  if (!d) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={'shrink-0 ' + className} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
