/* Chip Tycoon — tiny canvas chart library (line/area charts and donuts), no dependencies. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};
  var C = CT.Charts = {};

  function setup(canvas) {
    var dpr = G.devicePixelRatio || 1;
    var w = canvas.clientWidth || 300, h = canvas.clientHeight || 160;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }
  function niceTicks(min, max, n) {
    if (min === max) { max = min + 1; }
    var span = max - min, step = Math.pow(10, Math.floor(Math.log(span / n) / Math.LN10));
    var err = n / span * step;
    if (err <= 0.15) step *= 10; else if (err <= 0.35) step *= 5; else if (err <= 0.75) step *= 2;
    var t = [], v = Math.floor(min / step) * step;
    for (; v <= max + step * 0.5; v += step) t.push(v);
    return t;
  }

  // series: [{label, color, data:[[x,y],...], fill:bool}], opts: {fmtY, fmtX, yMin}
  C.line = function (canvas, series, opts) {
    opts = opts || {};
    var o = setup(canvas), ctx = o.ctx, w = o.w, h = o.h;
    var padL = 54, padR = 10, padT = series.length > 1 ? 22 : 10, padB = 22;
    var xs = [], ys = [];
    series.forEach(function (s) { s.data.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    ctx.font = '10px system-ui, sans-serif';
    if (xs.length < 2) {
      ctx.fillStyle = '#6b7a90'; ctx.textAlign = 'center'; ctx.fillText(opts.empty || '—', w / 2, h / 2); return;
    }
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    if (opts.yMin !== undefined) y0 = Math.min(y0, opts.yMin);
    if (opts.yMax !== undefined) y1 = Math.max(y1, opts.yMax);
    if (y0 === y1) { y1 = y0 + 1; }
    var ticks = niceTicks(y0, y1, 4);
    y0 = Math.min(y0, ticks[0]); y1 = Math.max(y1, ticks[ticks.length - 1]);
    var X = function (x) { return padL + (x - x0) / (x1 - x0 || 1) * (w - padL - padR); };
    var Y = function (y) { return h - padB - (y - y0) / (y1 - y0) * (h - padT - padB); };
    ctx.strokeStyle = 'rgba(140,160,190,0.15)'; ctx.fillStyle = '#7d8aa0'; ctx.lineWidth = 1; ctx.textAlign = 'right';
    ticks.forEach(function (t) {
      var yy = Math.round(Y(t)) + 0.5; ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(w - padR, yy); ctx.stroke();
      ctx.fillText(opts.fmtY ? opts.fmtY(t) : t, padL - 5, yy + 3);
    });
    ctx.textAlign = 'center';
    var nx = Math.max(2, Math.floor((w - padL) / 70));
    for (var i = 0; i <= nx; i++) {
      var xv = x0 + (x1 - x0) * i / nx;
      ctx.fillText(opts.fmtX ? opts.fmtX(xv) : xv.toFixed(0), X(xv), h - 6);
    }
    series.forEach(function (s) {
      if (!s.data.length) return;
      ctx.beginPath();
      s.data.forEach(function (p, i) { if (i) ctx.lineTo(X(p[0]), Y(p[1])); else ctx.moveTo(X(p[0]), Y(p[1])); });
      ctx.strokeStyle = s.color; ctx.lineWidth = 1.6; ctx.stroke();
      if (s.fill) {
        var base = Y(Math.max(y0, Math.min(0, y1)));
        ctx.lineTo(X(s.data[s.data.length - 1][0]), base); ctx.lineTo(X(s.data[0][0]), base); ctx.closePath();
        var g = ctx.createLinearGradient(0, padT, 0, h - padB);
        g.addColorStop(0, s.color + '66'); g.addColorStop(1, s.color + '05');
        ctx.fillStyle = g; ctx.fill();
      }
      var last = s.data[s.data.length - 1];
      ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(X(last[0]), Y(last[1]), 2.5, 0, 7); ctx.fill();
    });
    if (series.length > 1) {
      var lx = padL; ctx.textAlign = 'left';
      series.forEach(function (s) {
        ctx.fillStyle = s.color; ctx.fillRect(lx, 6, 8, 8);
        ctx.fillStyle = '#c4cfdf'; ctx.fillText(s.label, lx + 11, 14);
        lx += ctx.measureText(s.label).width + 24;
      });
    }
  };

  // items: [{label, color, value}]
  C.donut = function (canvas, items, opts) {
    opts = opts || {};
    var o = setup(canvas), ctx = o.ctx, w = o.w, h = o.h;
    var tot = items.reduce(function (a, b) { return a + Math.max(0, b.value); }, 0);
    ctx.font = '10px system-ui, sans-serif';
    if (tot <= 0) { ctx.fillStyle = '#6b7a90'; ctx.textAlign = 'center'; ctx.fillText(opts.empty || '—', w / 2, h / 2); return; }
    var legendW = Math.min(150, w * 0.45);
    var r = Math.min(h / 2 - 8, (w - legendW) / 2 - 8), cx = legendW + (w - legendW) / 2, cy = h / 2;
    var a = -Math.PI / 2;
    items.forEach(function (it) {
      var da = Math.max(0, it.value) / tot * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a, a + da); ctx.closePath();
      ctx.fillStyle = it.color; ctx.fill(); a += da;
    });
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'left';
    items.forEach(function (it, i) {
      var y = 14 + i * 15;
      ctx.fillStyle = it.color; ctx.fillRect(4, y - 8, 9, 9);
      ctx.fillStyle = '#c4cfdf'; ctx.fillText(it.label.slice(0, 16) + ' ' + (it.value / tot * 100).toFixed(1) + '%', 17, y);
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
