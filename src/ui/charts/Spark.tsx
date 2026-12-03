// Tiny SVG sparkline for KPI tiles and compact dashboards.
export function Spark({ data, color = '#4ea1ff', h = 34, fill = true }: { data: number[]; color?: string; h?: number; fill?: boolean }) {
  if (data.length < 2) return <div style={{ height: h }} />;
  const w = 100;
  const lo = Math.min(...data);
  const hi = Math.max(...data);
  const span = hi - lo || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 2 - ((v - lo) / span) * (h - 4)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block w-full" style={{ height: h }} aria-hidden="true">
      {fill ? <path d={`${d} L${w} ${h} L0 ${h} Z`} fill={color} opacity={0.12} /> : null}
      <path d={d} fill="none" stroke={color} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
