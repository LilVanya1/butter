import { useEffect, useRef } from 'react';
import { drawDonut, drawLine, type LineSeries } from './draw';

export function LineChart({
  series,
  fmtY,
  fmtX,
  yMin,
  empty,
  tall,
}: {
  series: LineSeries[];
  fmtY?: (v: number) => string;
  fmtX?: (v: number) => string;
  yMin?: number;
  empty?: string;
  tall?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawLine(ref.current, series, { fmtY, fmtX, yMin, empty });
  });
  return <canvas ref={ref} className={'block w-full ' + (tall ? 'h-[190px]' : 'h-[150px]')} />;
}

export function DonutChart({ items, empty }: { items: { label: string; color: string; value: number }[]; empty?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawDonut(ref.current, items, empty);
  });
  return <canvas ref={ref} className="block w-full h-[150px]" />;
}
