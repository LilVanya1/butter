export function setup(canvas: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 300;
  const h = canvas.clientHeight || 160;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

function niceTicks(min: number, max: number, n: number) {
  if (min === max) max = min + 1;
  const span = max - min;
  let step = Math.pow(10, Math.floor(Math.log(span / n) / Math.LN10));
  const err = n / span * step;
  if (err <= 0.15) step *= 10;
  else if (err <= 0.35) step *= 5;
  else if (err <= 0.75) step *= 2;
  const t: number[] = [];
  let v = Math.floor(min / step) * step;
  for (; v <= max + step * 0.5; v += step) t.push(v);
  return t;
}

export interface LineSeries { label: string; color: string; data: [number, number][]; fill?: boolean }

export function drawLine(canvas: HTMLCanvasElement, series: LineSeries[], opts: { fmtY?: (v: number) => string; fmtX?: (v: number) => string; yMin?: number; yMax?: number; empty?: string } = {}) {
  const o = setup(canvas);
  const { ctx, w, h } = o;
  const padL = 54, padR = 10, padT = series.length > 1 ? 22 : 10, padB = 22;
  const xs: number[] = [], ys: number[] = [];
  series.forEach((s) => s.data.forEach((p) => { xs.push(p[0]); ys.push(p[1]); }));
  ctx.font = '10px system-ui, sans-serif';
  if (xs.length < 2) { ctx.fillStyle = '#6b7a90'; ctx.textAlign = 'center'; ctx.fillText(opts.empty || '—', w / 2, h / 2); return; }
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (opts.yMin !== undefined) y0 = Math.min(y0, opts.yMin);
  if (opts.yMax !== undefined) y1 = Math.max(y1, opts.yMax);
  if (y0 === y1) y1 = y0 + 1;
  const ticks = niceTicks(y0, y1, 4);
  y0 = Math.min(y0, ticks[0]); y1 = Math.max(y1, ticks[ticks.length - 1]);
  const toX = (x: number) => padL + (x - x0) / (x1 - x0 || 1) * (w - padL - padR);
  const toY = (y: number) => h - padB - (y - y0) / (y1 - y0) * (h - padT - padB);
  ctx.strokeStyle = 'rgba(140,160,190,0.15)'; ctx.fillStyle = '#7d8aa0'; ctx.lineWidth = 1; ctx.textAlign = 'right';
  ticks.forEach((t) => {
    const yy = Math.round(toY(t)) + 0.5;
    ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(w - padR, yy); ctx.stroke();
    ctx.fillText(opts.fmtY ? opts.fmtY(t) : String(t), padL - 5, yy + 3);
  });
  ctx.textAlign = 'center';
  const nx = Math.max(2, Math.floor((w - padL) / 70));
  for (let i = 0; i <= nx; i++) {
    const xv = x0 + (x1 - x0) * i / nx;
    ctx.fillText(opts.fmtX ? opts.fmtX(xv) : xv.toFixed(0), toX(xv), h - 6);
  }
  series.forEach((s) => {
    if (!s.data.length) return;
    ctx.beginPath();
    s.data.forEach((p, i) => { if (i) ctx.lineTo(toX(p[0]), toY(p[1])); else ctx.moveTo(toX(p[0]), toY(p[1])); });
    ctx.strokeStyle = s.color; ctx.lineWidth = 1.6; ctx.stroke();
    if (s.fill) {
      const base = toY(Math.max(y0, Math.min(0, y1)));
      ctx.lineTo(toX(s.data[s.data.length - 1][0]), base); ctx.lineTo(toX(s.data[0][0]), base); ctx.closePath();
      const g = ctx.createLinearGradient(0, padT, 0, h - padB);
      g.addColorStop(0, s.color + '66'); g.addColorStop(1, s.color + '05');
      ctx.fillStyle = g; ctx.fill();
    }
    const last = s.data[s.data.length - 1];
    ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(toX(last[0]), toY(last[1]), 2.5, 0, 7); ctx.fill();
  });
  if (series.length > 1) {
    let lx = padL; ctx.textAlign = 'left';
    series.forEach((s) => {
      ctx.fillStyle = s.color; ctx.fillRect(lx, 6, 8, 8);
      ctx.fillStyle = '#c4cfdf'; ctx.fillText(s.label, lx + 11, 14);
      lx += ctx.measureText(s.label).width + 24;
    });
  }
}

export function drawDonut(canvas: HTMLCanvasElement, items: { label: string; color: string; value: number }[], empty = '—') {
  const { ctx, w, h } = setup(canvas);
  const tot = items.reduce((a, b) => a + Math.max(0, b.value), 0);
  ctx.font = '10px system-ui, sans-serif';
  if (tot <= 0) { ctx.fillStyle = '#6b7a90'; ctx.textAlign = 'center'; ctx.fillText(empty, w / 2, h / 2); return; }
  const legendW = Math.min(150, w * 0.45);
  const r = Math.min(h / 2 - 8, (w - legendW) / 2 - 8);
  const cx = legendW + (w - legendW) / 2, cy = h / 2;
  let a = -Math.PI / 2;
  items.forEach((it) => {
    const da = Math.max(0, it.value) / tot * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a, a + da); ctx.closePath();
    ctx.fillStyle = it.color; ctx.fill(); a += da;
  });
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.textAlign = 'left';
  items.forEach((it, i) => {
    const y = 14 + i * 15;
    ctx.fillStyle = it.color; ctx.fillRect(4, y - 8, 9, 9);
    ctx.fillStyle = '#c4cfdf'; ctx.fillText(it.label.slice(0, 16) + ' ' + (it.value / tot * 100).toFixed(1) + '%', 17, y);
  });
}
