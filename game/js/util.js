/* Chip Tycoon — small helpers shared by engine and UI. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};

  CT.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  CT.lerp = function (a, b, t) { return a + (b - a) * t; };

  // deterministic PRNG (mulberry32) — state lives inside the save
  CT.rand = function (S) {
    var t = (S.rng = (S.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  CT.randRange = function (S, a, b) { return a + (b - a) * CT.rand(S); };
  CT.pick = function (S, arr) { return arr[Math.floor(CT.rand(S) * arr.length) % arr.length]; };

  var EPOCH = Date.UTC(1971, 0, 1);
  CT.dateOf = function (day) {
    var d = new Date(EPOCH + Math.floor(day) * 86400000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), doy: Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) };
  };
  CT.dayOf = function (y, m, d) { return Math.round((Date.UTC(y, (m || 1) - 1, d || 1) - EPOCH) / 86400000); };
  CT.yearFrac = function (day) { var dt = CT.dateOf(day); return dt.y + dt.doy / 365; };
  CT.fmtDate = function (day) { var d = CT.dateOf(day); return d.y + '/' + d.m + '/' + d.d; };

  // piecewise log-linear interpolation on [[x, y], ...]
  CT.logInterp = function (table, x) {
    if (x <= table[0][0]) return table[0][1];
    for (var i = 1; i < table.length; i++) {
      if (x <= table[i][0]) {
        var a = table[i - 1], b = table[i], t = (x - a[0]) / (b[0] - a[0]);
        return Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * t);
      }
    }
    var p = table[table.length - 2], q = table[table.length - 1];
    var slope = (Math.log(q[1]) - Math.log(p[1])) / (q[0] - p[0]);
    return q[1] * Math.exp(slope * (x - q[0]));
  };

  // US CPI-U multipliers: value of $1 of 1971 in later years (BLS CPI via in2013dollars.com; 2026 = 337.5 / 40.5).
  CT.CPI = [[1971, 1], [1975, 1.33], [1980, 2.03], [1985, 2.66], [1990, 3.23], [1993, 3.57], [1995, 3.76], [2000, 4.25],
    [2005, 4.82], [2007, 5.12], [2010, 5.38], [2015, 5.85], [2018, 6.20], [2020, 6.39], [2022, 7.23], [2023, 7.52],
    [2024, 7.74], [2025, 7.96], [2026, 8.33], [2030, 9.1]];
  // Every amount in the game is in constant 2026 US dollars. These helpers convert for display only.
  CT.cpi = function (yf) { return CT.logInterp(CT.CPI, yf); };
  CT.toNominal = function (usd2026, yf) { return usd2026 * CT.cpi(yf) / CT.cpi(2026); };
  CT.fromNominal = function (usd, yf) { return usd * CT.cpi(2026) / CT.cpi(yf); };
  // kept for code that still calls them: constant dollars → no inflation scaling
  CT.inflation = function () { return 1; };
  CT.priceLevel = function () { return 1; };

  CT.fmtMoney = function (v) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    var s = v < 0 ? '-' : '', a = Math.abs(v);
    if (a >= 1e12) return s + '$' + (a / 1e12).toFixed(2) + 'T';
    if (a >= 1e9) return s + '$' + (a / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(2) + 'M';
    if (a >= 1e4) return s + '$' + (a / 1e3).toFixed(1) + 'K';
    if (a >= 100) return s + '$' + a.toFixed(0);
    return s + '$' + a.toFixed(2);
  };
  CT.fmtNum = function (v) {
    var a = Math.abs(v);
    if (a >= 1e12) return (v / 1e12).toFixed(2) + 'T';
    if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
    if (a >= 1e4) return (v / 1e3).toFixed(1) + 'K';
    return Math.round(v).toString();
  };
  // performance given in MIPS
  CT.fmtPerf = function (mips) {
    if (mips >= 1e6) return (mips / 1e6).toFixed(2) + ' TIPS';
    if (mips >= 1e3) return (mips / 1e3).toFixed(2) + ' GIPS';
    if (mips >= 1) return mips.toFixed(mips >= 100 ? 0 : 2) + ' MIPS';
    return (mips * 1000).toFixed(0) + ' KIPS';
  };
  CT.fmtFreq = function (mhz) { return mhz >= 1000 ? (mhz / 1000).toFixed(2) + ' GHz' : mhz.toFixed(mhz < 10 ? 2 : 0) + ' MHz'; };
  CT.fmtKB = function (kb) { return kb >= 1024 ? (kb / 1024) + ' MB' : kb + ' KB'; };
  CT.fmtPct = function (v, d) { return (v * 100).toFixed(d === undefined ? 1 : d) + '%'; };
})(typeof window !== 'undefined' ? window : globalThis);
