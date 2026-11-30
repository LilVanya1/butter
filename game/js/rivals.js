/* Chip Tycoon — AI competitors: research, launch, reprice, advertise, expand, react to the player. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};

  CT.initRival = function (S, def) {
    var d = CT.diff(S);
    var r = {
      id: def.id, name: def.name, color: def.color, focus: def.focus, style: def.style, lag: def.lag, prefix: def.prefix,
      cash: def.cash * (0.8 + 0.2 * d.rival), brand: def.brand, products: [], capacity: 200, util: 0,
      monthRev: 0, monthUnits: 0, rev12: [], model: 0, nextLaunch: Math.floor(CT.rand(S) * 200), lastLaunch: -999,
      adBoost: 0, adLeft: 0, dead: false, nodeIdx: 0
    };
    if (def.hist) {
      r.hist = true; r.entered = false; r.enter = def.enter; r.exit = def.exit; r.why = def.why || ''; r.by = def.by || '';
      r.capShare = def.capShare; r.next = def.next || ''; r.chipPtr = 0; r.delay = 0; r.capacity = 0; r.style = def.style;
      r.logo = def.logo; r.full = def.full; r.lag = 0.3; r.backed = !!def.backed; r.brandBase = def.brand; r.nextLaunch = 1e9; r.genN = 0;
    }
    return r;
  };
  CT.rivalEco = function (r, yf) {
    if (!r.hist) return 1;
    var c = CT.histCompany(r.id); if (!c || !c.eco) return 1;
    var m = 1; c.eco.forEach(function (e) { if (yf >= e[0]) m = e[1]; });
    return m;
  };
  // embedded design-win stickiness: a historical MCU/embedded chip stays in products for years
  // (toolchains, certification, long supply contracts), so it gets an extra pull in the embedded segment only
  CT.EMB_STICK = 1.8;
  CT.rivalEmb = function (r, q) {
    if (!r.hist || !q || q.mainSeg !== 'emb') return 1;
    var c = CT.histCompany(r.id), hc = q.hist !== undefined ? CT.HIST_CHIPS[q.hist] : null;
    if (c && c.emb) return c.emb;
    return hc && hc.yf >= 1989 ? CT.EMB_STICK : 1;
  };
  // keep the line-up small: retire the oldest; a historical rival keeps up to 4 main chips plus up to 3 embedded ones
  function trimLineup(r) {
    if (!r.hist) { while (r.products.length > 3) r.products.shift(); return; }
    var isE = function (q) { return q.mainSeg === 'emb' && r.focus !== 'emb'; };
    var main = r.products.filter(function (q) { return !isE(q); }), emb = r.products.filter(isE);
    while (main.length > CT.HIST_KEEP) main.shift();
    while (emb.length > 3) emb.shift();
    r.products = r.products.filter(function (q) { return main.indexOf(q) >= 0 || emb.indexOf(q) >= 0; });
  }
  CT.rivalActive = function (r) { return !r.dead && r.entered !== false; };
  CT.rivalVisible = function (r) { return r.entered !== false; };

  // rivals' fab economics, kept consistent with the player's lines (per unit/day of capacity, 2026 $)
  // A rival unit of capacity = 1 chip/day. We price it with the same line model as the player's fab,
  // assuming a typical ~80 mm² die (or 12 mm² in the DIP era) on the rival's current node.
  // typical flagship die area by year (4004 12 mm², 8086 33, 386 104, Pentium 294, PIII 80–128, Core 2 143, Zen/Core ~150–250)
  CT.TYPICAL_AREA = [[1971, 14], [1978, 33], [1985, 100], [1993, 200], [2000, 130], [2010, 200], [2020, 160], [2030, 160]];
  CT.SEG_AREA_K = { high: 1, mid: 0.6, low: 0.35, emb: 0.15 };
  function techAt(nodeIdx, ty) {
    var tr = CT.TRANSISTORS[0], pk = CT.PACKAGES[0];
    CT.TRANSISTORS.forEach(function (t) { if (t.year <= ty && t.minNode <= nodeIdx) tr = t; });
    CT.PACKAGES.forEach(function (p) { if (p.year <= ty) pk = p; });
    return { node: CT.NODES[nodeIdx], trans: tr, pkg: pk };
  }
  CT.rivalUnitCost = function (nodeIdx, segId, ty, yf) {
    var tc = techAt(nodeIdx, ty);
    var area = Math.max(4, Math.min(CT.logInterp(CT.TYPICAL_AREA, ty) * (CT.SEG_AREA_K[segId] || 0.5), tc.pkg.maxArea));
    var yc = CT.yieldAndCost({ node: tc.node.id, trans: tc.trans.id, pkg: tc.pkg.id, freq: CT.maxFreq(tc.node, tc.trans) * 0.85, area: area }, yf, tc.node.wafer);
    return yc.unitCost;
  };
  function goodPerLineDay(nodeIdx, yf) {
    var node = CT.NODES[nodeIdx], area = Math.max(4, CT.logInterp(CT.TYPICAL_AREA, yf) * 0.5);
    var y = CT.murphyYield(area, CT.defectDensity(node, yf));
    return CT.WAFERS_PER_LINE_MONTH / 30 * CT.diesPerWafer(node.wafer, area) * y;
  }
  // per-chip fixed fab cost when the rival's lines make a die of this size on this node
  CT.rivalOpexForDie = function (yf, nodeIdx, die) {
    var node = CT.NODES[nodeIdx || 0];
    var y = CT.murphyYield(die, CT.defectDensity(node, yf));
    var good = CT.WAFERS_PER_LINE_MONTH / 30 * CT.diesPerWafer(node.wafer, die) * y;
    return CT.lineOpexNode(node, yf) / Math.max(1, good);
  };
  CT.rivalOpexPerUnit = function (yf, nodeIdx) { nodeIdx = nodeIdx || 0; return CT.lineOpexNode(CT.NODES[nodeIdx], yf) / goodPerLineDay(nodeIdx, yf); };
  CT.rivalCapexPerUnit = function (yf, nodeIdx) { nodeIdx = nodeIdx || 0; return CT.lineCostNode(CT.NODES[nodeIdx]) / goodPerLineDay(nodeIdx, yf); };

  CT.rivalValuation = function (S, r) {
    var rev = r.rev12.reduce(function (a, b) { return a + b; }, 0);
    return Math.max(0, r.cash + rev * 2.4 + r.brand * 170000);
  };

  function techYear(S, r, yf) { return yf - r.lag / CT.diff(S).rival - 0.3; }

  function launch(S, r, yf, segId, reason) {
    var seg = CT.segById(segId);
    var ty = techYear(S, r, yf);
    var styleP = r.style === 'perf' ? 1.15 : r.style === 'balanced' ? 1.0 : 0.88;
    var styleC = r.style === 'perf' ? 1.1 : r.style === 'balanced' ? 1.0 : 0.82;
    var perf = CT.frontier(ty) * seg.perfRel * CT.randRange(S, 0.95, 1.3) * styleP * (0.85 + 0.15 * CT.diff(S).rival);
    // answer the player's best chip in this segment (bounded by the rival's process technology)
    var yourBest = 0;
    S.products.forEach(function (p) { if (p.status === 'sale' && p.seg && (p.seg[segId] || 0) > 0.1) yourBest = Math.max(yourBest, p.perf); });
    if (yourBest > perf) perf = Math.min(yourBest * CT.randRange(S, 0.85, 1.1), CT.frontier(ty) * seg.perfRel * 2.2 * styleP);
    var pr = perf / (CT.frontier(yf) * seg.perfRel);
    var nodeIdx = 0;
    CT.NODES.forEach(function (n, i) { if (n.year <= ty) nodeIdx = i; });
    r.nodeIdx = nodeIdx;
    var price = CT.segAnchor(seg, yf) * Math.pow(CT.clamp(pr, 0.3, 3), 0.5) * styleC * CT.randRange(S, 0.9, 1.1);
    // competition: rivals also price off their own cost (value players hardest)
    var uc = CT.rivalUnitCost(nodeIdx, segId, ty, yf) * CT.randRange(S, 0.9, 1.2);
    // full cost = variable cost + the fab's fixed cost per chip at full load
    var full = uc + CT.rivalOpexPerUnit(yf, nodeIdx);
    var markup = r.style === 'perf' ? 3.2 : r.style === 'balanced' ? 2.4 : 1.8;
    price = Math.max(full * 1.15, Math.min(price, full * markup * CT.randRange(S, 0.9, 1.15)));
    var power = seg.powHalf * CT.randRange(S, 0.15, 0.45);
    r.model++;
    var name = r.prefixName || (r.prefix + (r.id === 'kvant' ? (r.model * 100 + 0) : r.id === 'zephyr' ? (r.model * 10) : r.model));
    r.prefixName = '';
    var q = { name: name, seg: {}, mainSeg: segId, perf: perf, price: price, unitCost: uc, fullCost: full,
      power: power, temp: 30 + power * CT.randRange(S, 0.4, 1.2) / Math.max(1, seg.powHalf / 30), launch: S.day, sold: 0, node: CT.NODES[nodeIdx].id };
    q.temp = Math.min(q.temp, 80);
    r.products.push(q);
    r.lastLaunch = S.day;
    r.nextLaunch = S.day + Math.round(CT.randRange(S, 300, 650) / CT.diff(S).rival);
    // keep the line-up small: retire the oldest
    trimLineup(r);
    CT.news(S, reason === 'react' ? 'rival_react' : 'rival_launch', { r: r.name, name: name, perf: CT.fmtPerf(perf), price: CT.fmtMoney(price) }, 'rival');
    return q;
  }
  CT.rivalLaunch = launch;

  // ------------------------------------------------------------------ historical chips through the same stat model
  var KB_T = 8192 * 6.5;
  CT.nearestNode = function (nm) {
    var best = CT.NODES[0], bd = 1e9;
    CT.NODES.forEach(function (n) { var d = Math.abs(Math.log(n.nm / nm)); if (d < bd - 1e-9) { bd = d; best = n; } });
    return best;
  };
  function histTech(c) {
    var node = CT.nearestNode(c.nm), tr = CT.TRANSISTORS[0], pk = null;
    CT.TRANSISTORS.forEach(function (t) { if (t.year <= c.y && t.minNode <= node.idx) tr = t; });
    var T = c.T || (c.die * node.density), die = c.die || (T / node.density);
    var avail = CT.PACKAGES.filter(function (p) { return p.year <= c.y; });
    if (c.flags.indexOf('c') >= 0) { var mcm = avail.filter(function (p) { return p.chiplet; })[0]; if (mcm) pk = mcm; }
    if (!pk) pk = avail.filter(function (p) { return !p.chiplet && p.maxArea >= die && p.maxPow >= c.tdp && p.maxCores >= c.cores; }).slice(-1)[0];
    if (!pk) pk = avail.filter(function (p) { return !p.chiplet; }).slice(-1)[0];
    return { node: node, trans: tr, pkg: pk, T: T, die: die };
  }
  // model MIPS with the player's IPC formula (design.js) from real transistor count, clock, cores and caches
  CT.histModelPerf = function (c) {
    var tc = histTech(c), cores = Math.max(1, c.cores);
    var l2c = c.l2 / cores;
    var cacheT = ((c.l1 + l2c) * cores + c.l3) * KB_T;
    var logicT = Math.max(1, tc.T - Math.min(cacheT, 0.85 * tc.T));
    var pc = Math.max(logicT / cores, 300);
    var ipcBase = 0.12 * Math.pow(Math.min(pc, 3e6) / 2300, 0.12);
    if (pc > 3e6) ipcBase *= Math.pow(pc / 3e6, 0.12);
    var mult = 1;
    CT.ARCH.forEach(function (a) { if (a.year <= c.y && a.ipc) mult *= Math.pow(1 + a.ipc, Math.min(1, pc / (a.reqT || 1))); });
    var cacheBoost = 1 + 0.22 * (1 - Math.exp(-c.l1 / 8)) + 0.18 * (1 - Math.exp(-l2c / 256)) + 0.14 * (1 - Math.exp(-c.l3 / 4096));
    var memCap = 3 + 3 * c.l1 + 1.2 * l2c + 0.12 * c.l3;
    var memPen = c.mhz > memCap ? 1 / (1 + 0.5 * (c.mhz - memCap) / memCap) : 1;
    var coreScale = cores / (1 + 0.012 * (cores - 1));
    var smt = c.thr > c.cores ? 1.22 : 1;
    return c.mhz * ipcBase * mult * cacheBoost * memPen * coreScale * smt;
  };
  function refPerf(c) {
    var r = CT.HIST_MIPS_REF[c.name];
    if (r === undefined) return 0;
    return r < 50 ? r * c.mhz : r;
  }
  // calibration: real benchmark ÷ model, smoothed over time, applied to chips without a published figure
  var CAL = null;
  CT.histCalibration = function () {
    if (CAL) return CAL;
    var pts = [];
    CT.HIST_CHIPS.forEach(function (c) { var r = refPerf(c); if (r > 0) pts.push([c.yf, r / CT.histModelPerf(c)]); });
    pts.sort(function (a, b) { return a[0] - b[0]; });
    // geometric 3-point smoothing
    CAL = pts.map(function (p, i) {
      var a = pts[Math.max(0, i - 1)][1], b = p[1], d = pts[Math.min(pts.length - 1, i + 1)][1];
      return [p[0], Math.pow(a * b * d, 1 / 3)];
    });
    return CAL;
  };
  // calibration factor for a chip without a published figure: the same company's nearest benchmarked chip
  // within 3 years (same micro-architecture family), otherwise the smoothed all-industry curve
  function chipCal(c) {
    var best = null, bd = 3.01;
    CT.HIST_CHIPS.forEach(function (o) {
      if (o.co !== c.co) return;
      var r = refPerf(o); if (!(r > 0)) return;
      var d = Math.abs(o.yf - c.yf); if (d < bd) { bd = d; best = r / CT.histModelPerf(o); }
    });
    return best || CT.logInterp(CT.histCalibration(), c.yf);
  }
  var STATS = {};
  CT.histStats = function (c) {
    if (STATS[c.idx]) return STATS[c.idx];
    var tc = histTech(c);
    var model = CT.histModelPerf(c), ref = refPerf(c);
    var cal = chipCal(c);
    var perf = ref > 0 ? ref : model * cal;
    var temp = 25 + c.tdp * tc.pkg.rth;
    if (c.tdp > tc.pkg.maxPow) temp += (c.tdp - tc.pkg.maxPow) * tc.pkg.rth * 0.5;
    var st = { node: tc.node, trans: tc.trans, pkg: tc.pkg, T: tc.T, die: tc.die, perf: perf, model: model, ref: ref, cal: cal,
      power: c.tdp, temp: Math.min(temp, 84), price2026: CT.fromNominal(c.price, c.yf) };
    STATS[c.idx] = st;
    return st;
  };
  CT.histUnitCost = function (c, yf) {
    var st = CT.histStats(c), fmax = CT.maxFreq(st.node, st.trans);
    return CT.yieldAndCost({ node: st.node.id, trans: st.trans.id, pkg: st.pkg.id, freq: Math.min(c.mhz, 0.85 * fmax), area: st.die }, yf, st.node.wafer).unitCost;
  };
  CT.HIST_KEEP = 4;
  function histLaunch(S, r, c, yf) {
    var st = CT.histStats(c);
    var uc = CT.histUnitCost(c, yf);
    var opexU = CT.rivalOpexForDie(yf, st.node.idx, st.pkg.chiplet ? st.die / 4 : st.die);
    var full = uc + opexU;
    r.nodeIdx = st.node.idx; r.opexU = opexU; r.dieRef = st.pkg.chiplet ? st.die / 4 : st.die;
    var q = { name: c.name, hist: c.idx, seg: {}, mainSeg: c.seg, perf: st.perf, price: st.price2026, unitCost: uc, fullCost: full,
      power: st.power, temp: st.temp, launch: S.day, sold: 0, node: st.node.id, launchPrice: st.price2026 };
    r.products.push(q);
    r.lastLaunch = S.day;
    trimLineup(r);
    CT.news(S, 'hist_launch', { r: r.name, name: c.name, node: c.nm >= 1000 ? (c.nm / 1000) + (CT.lang === 'en' ? ' µm' : ' мкм') : c.nm + (CT.lang === 'en' ? ' nm' : ' нм'),
      clock: c.mhz >= 1000 ? (c.mhz / 1000).toFixed(2).replace(/\.?0+$/, '') + (CT.lang === 'en' ? ' GHz' : ' ГГц') : c.mhz + (CT.lang === 'en' ? ' MHz' : ' МГц'),
      cores: c.cores + '/' + c.thr, perf: CT.fmtPerf(st.perf), price: CT.fmtMoney(st.price2026) }, 'chronicle');
    return q;
  }
  CT.histLaunch = histLaunch;
  CT.histChipsOf = function (id) { return CT.HIST_CHIPS.filter(function (c) { return c.co === id; }).sort(function (a, b) { return a.yf - b.yf || a.idx - b.idx; }); };
  // monthly lifecycle of a historical rival: entry, scripted releases (delayed/cancelled if the player crushes it), exit
  function histMonthly(S, r, yf, youShare) {
    if (r.dead) return false;
    if (!r.entered) {
      if (yf < r.enter) return false;
      r.entered = true;
      r.capacity = Math.max(150, CT.logInterp(CT.DEMAND, yf) * CT.diff(S).demand * r.capShare);
      CT.news(S, 'hist_enter', { r: r.name }, 'chronicle');
    }
    if (yf >= r.exit) {
      r.dead = true; r.exited = true; r.products = [];
      var by = r.by ? CT.rivalName(S, r.by) : '';
      CT.news(S, 'hist_exit_' + (r.why || 'fade'), { r: r.name, by: by }, 'chronicle');
      return false;
    }
    var chips = CT.histChipsOf(r.id);
    while (r.chipPtr < chips.length && chips[r.chipPtr].yf + r.delay / 12 <= yf) {
      var c = chips[r.chipPtr];
      // a crushed or broke rival slips its roadmap or cancels chips
      if (r.cash < 0 && !r.backed && CT.rand(S) < 0.3) { r.chipPtr++; CT.news(S, 'hist_cancel', { r: r.name, name: c.name }, 'chronicle'); continue; }
      if (youShare > 0.5 && r.delay < 6 && CT.rand(S) < 0.1) { r.delay += 1 + Math.floor(CT.rand(S) * 2); CT.news(S, 'hist_delay', { r: r.name, name: c.name }, 'chronicle'); break; }
      histLaunch(S, r, c, yf);
      r.chipPtr++;
    }
    // past the scripted line-up: keep releasing generic successors named in the family style
    if (r.chipPtr >= chips.length && r.next && S.day - r.lastLaunch > 540) {
      r.genN = r.genN || 0; r.genN++;
      var base = { intol: 4, amb: 10, qualcon: 9, samsong: 2600, mediateq: 9600, appel: 6 }[r.id] || 1;
      r.prefixName = r.next.replace('{n}', base + r.genN);
      launch(S, r, yf, r.focus, 'normal');
    }
    return true;
  }

  CT.rivalsDay = function (S, yf) {
    S.rivals.forEach(function (r) {
      if (!CT.rivalActive(r)) return;
      if (r.adLeft > 0 && --r.adLeft === 0) r.adBoost = 0;
      r.opexU = r.opexU || CT.rivalOpexPerUnit(yf, r.nodeIdx);
      r.cash -= r.capacity * r.opexU; // operating cost of their fabs
    });
  };

  CT.rivalsMonthly = function (S, yf) {
    var d = CT.diff(S), ref = CT.logInterp(CT.PRICE_REF, yf);
    var shares = S.lastShares || {};
    S.rivals.forEach(function (r) {
      if (r.hist) {
        var ysh = 0; CT.SEGMENTS.forEach(function (sg) { ysh += ((shares[sg.id] || {}).you || 0) * sg.share; });
        if (!histMonthly(S, r, yf, ysh)) return;
      }
      if (r.dead) return;
      r.rev12.push(r.monthRev); if (r.rev12.length > 12) r.rev12.shift();
      r.cash -= r.monthRev * 0.06; // R&D
      var monthRev = r.monthRev;
      r.monthRev = 0; r.monthUnits = 0;

      var focusShare = shares[r.focus] ? (shares[r.focus][r.id] || 0) : 0;
      var youShare = shares[r.focus] ? (shares[r.focus].you || 0) : 0;
      var hasFocus = r.products.some(function (q) { return q.mainSeg === r.focus; });

      // react to a player lead in the rival's home segment
      var react = youShare > 0.3 && youShare > focusShare * 1.5 && S.day - r.lastLaunch > 240;
      if (r.hist) {
        // history decides what they release; they still fight back on price
        if (react && CT.rand(S) < 0.5) r.products.forEach(function (q) { q.price = Math.max((q.fullCost || q.unitCost) * 1.05, q.price * 0.92); });
      } else if (react) {
        r.products.forEach(function (q) { q.price = Math.max((q.fullCost || q.unitCost) * 1.1, q.price * 0.9); });
        launch(S, r, yf, r.focus, 'react');
      } else if (S.day >= r.nextLaunch || !hasFocus) {
        var seg = (!hasFocus || CT.rand(S) < 0.65) ? r.focus : CT.pick(S, CT.SEGMENTS).id;
        launch(S, r, yf, seg, 'normal');
      }

      // repricing
      if (r.hist) r.products.forEach(function (q) {
        // street prices erode ~10%/year; discounts when fabs idle, small rises when sold out
        q.price *= 0.991;
        if (r.util < 0.3) q.price *= 0.93; else if (r.util < 0.5) q.price *= 0.96; else if (r.util < 0.7) q.price *= 0.985; else if (r.util > 0.98) q.price *= 1.02;
        // a chip that is not selling in its own segment is discounted hard (street price follows the market)
        var qs = q.seg && q.seg[q.mainSeg] !== undefined ? q.seg[q.mainSeg] : 0.2;
        if (qs < 0.05) q.price *= 0.92; else if (qs < 0.12) q.price *= 0.97;
        q.price = Math.max(q.price, (q.fullCost || q.unitCost) * 1.05);
      });
      else r.products.forEach(function (q) {
        var s = q.seg && q.seg[q.mainSeg] !== undefined ? q.seg[q.mainSeg] : 0.2;
        q.price *= 0.988;
        if (s < 0.08) q.price *= 0.93;
        else if (s < 0.15 && CT.rand(S) < 0.5) q.price *= 0.97;
        else if (s > 0.45) q.price *= 1.03;
        q.price = Math.max(q.price, (q.fullCost || q.unitCost) * (r.hist ? 1.0 : 1.1));
      });
      // retire very old products
      r.products = r.products.filter(function (q) { return S.day - q.launch < 365 * (r.hist ? (q.mainSeg === 'emb' ? 12 : 6) : 7) || r.products.length === 1; });

      // advertising
      r.opexU = r.hist && r.dieRef ? CT.rivalOpexForDie(yf, r.nodeIdx, r.dieRef) : CT.rivalOpexPerUnit(yf, r.nodeIdx);
      var opexM = r.capacity * r.opexU * 30;
      if (r.adLeft <= 0 && r.cash > opexM * 6 && CT.rand(S) < 0.1 * d.rival) {
        var spend = Math.min(r.cash * 0.04, 150e6);
        r.cash -= spend; r.adBoost = 0.25; r.adLeft = 60; r.brand = CT.brandGain(r.brand, 4);
        CT.news(S, 'rival_ad', { r: r.name, cost: CT.fmtMoney(spend) }, 'rival');
      }
      // capacity: historical rivals build (or buy foundry capacity) to follow their demand
      if (r.hist) {
        var want = r.util * r.capacity, tgt = Math.max(60, want * 1.1);
        if (tgt > r.capacity) {
          var addH = Math.min(tgt - r.capacity, r.capacity * 0.6 + 200), costH = addH * r.opexU * 7 * 365 * 0.4;
          if (r.cash > costH || r.backed) { r.cash -= costH; r.capacity += addH; }
        } else if (r.util < 0.75) r.capacity = Math.max(60, r.capacity * 0.9 + tgt * 0.1);
      } else if (r.util > 0.9) {
        var add = r.capacity * 0.25, cost = add * (r.hist && r.dieRef ? r.opexU * 7 * 365 * 0.5 : CT.rivalCapexPerUnit(yf, r.nodeIdx));
        if (r.cash > cost * 2) {
          r.cash -= cost; r.capacity += add;
          if (CT.rand(S) < 0.25) CT.news(S, 'rival_expand', { r: r.name }, 'rival');
        }
      } else if (r.util < 0.6 && r.capacity > 30) {
        r.capacity *= r.util < 0.35 ? 0.85 : 0.93;
      }
      // brand drift
      var all = 0, mine = 0;
      CT.SEGMENTS.forEach(function (seg) { var sh = shares[seg.id] || {}; all += 1; mine += sh[r.id] || 0; });
      var target = 10 + 80 * Math.sqrt(mine / all);
      if (r.hist) target = Math.max(target, r.brandBase);
      // the x86 owner's brand rides the platform (“Intol Inside”): floor rises with each x86 event
      if (r.hist && S.x86 && CT.x86Share(S, r.id) >= 1) target = Math.max(target, r.brandBase + 6 * S.x86.fired.length);
      r.brand = CT.clamp(r.brand + (target - r.brand) * 0.03, 0, 100);
      // distress (a group-backed CPU division gets bailed out by its parent and leaves only on its historical date)
      if (r.cash < 0 && r.backed) { r.cash = 0; r.capacity *= 0.95; }
      // the parent group keeps a minimum fab base (≈40% of the CPU arm's historical share) running: idle fabs → price war
      if (r.hist && r.backed) r.capacity = Math.max(r.capacity, CT.logInterp(CT.DEMAND, yf) * d.demand * r.capShare * 0.4);
      if (r.cash < 0) {
        r.capacity *= 0.9;
        var rev = r.rev12.reduce(function (a, b) { return a + b; }, 0);
        if (r.cash < -(rev * 0.5 + 65e6)) {
          r.dead = true; r.products = [];
          CT.news(S, 'rival_bankrupt', { r: r.name }, 'rival');
        }
      }
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
