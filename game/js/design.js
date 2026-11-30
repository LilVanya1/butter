/* Chip Tycoon — CPU design model: turns a design spec into transistors, performance,
 * power, heat, yield, unit cost and R&D cost/time. Pure functions, no DOM. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};

  CT.L1_STEPS = [0, 0.25, 0.5, 1, 2, 4, 8, 16, 32, 64, 128, 256];
  CT.L2_STEPS = [0, 64, 128, 256, 512, 1024, 2048, 4096, 8192];
  CT.L3_STEPS = [0, 1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144];
  CT.L2_MIN_NODE = 5;   // 1 µm
  CT.L3_MIN_NODE = 12;  // 130 nm
  var KB_TRANSISTORS = 8192 * 6.5; // 6T SRAM + tags/overhead
  var WAFERS_PER_LINE_MONTH = 60;
  CT.WAFERS_PER_LINE_MONTH = WAFERS_PER_LINE_MONTH;

  CT.nodeById = function (id) { for (var i = 0; i < CT.NODES.length; i++) if (CT.NODES[i].id === id) return CT.NODES[i]; return CT.NODES[0]; };
  CT.transById = function (id) { for (var i = 0; i < CT.TRANSISTORS.length; i++) if (CT.TRANSISTORS[i].id === id) return CT.TRANSISTORS[i]; return CT.TRANSISTORS[0]; };
  CT.pkgById = function (id) { for (var i = 0; i < CT.PACKAGES.length; i++) if (CT.PACKAGES[i].id === id) return CT.PACKAGES[i]; return CT.PACKAGES[0]; };
  CT.archById = function (id) { for (var i = 0; i < CT.ARCH.length; i++) if (CT.ARCH[i].id === id) return CT.ARCH[i]; return null; };

  CT.frontier = function (yf) { return CT.logInterp(CT.FRONTIER, yf); };

  // defect density D0 (defects / cm²): a new process starts dirty and learns down to its mature level.
  // τ ≈ 1.2 years (TSMC N7 reached ~0.09/cm² about three quarters after volume ramp).
  CT.D0_TAU = 1.2;
  CT.defectDensity = function (node, yf) {
    var age = Math.max(0, yf - node.year);
    return node.d0Mature + (node.d0New - node.d0Mature) * Math.exp(-age / CT.D0_TAU);
  };
  // foundry-equivalent price of a processed wafer (2026 $); old nodes get cheaper as fabs depreciate
  // (CSET: 90 nm sold for ~$1,650 in 2020 dollars sixteen years after launch).
  CT.waferPrice = function (node, yf) {
    var age = Math.max(0, yf - node.year);
    return node.waferPrice * (0.65 + 0.35 * Math.exp(-age / 4));
  };
  // what an own-fab wafer costs us per start (materials, masks, labour, variable overhead).
  // Foundries run ~50–60% gross margin, so their cost is roughly half the sale price; the rest of an IDM's
  // cost is the fixed line opex and the line purchase (see engine: lineOpex / lineCost).
  CT.WAFER_COST_SHARE = 0.45;
  CT.waferCost = function (node, yf) { return CT.waferPrice(node, yf) * CT.WAFER_COST_SHARE; };
  CT.SCRIBE_MM = 0.1; // saw street between dies
  CT.edgeExclusion = function (waferMM) { return waferMM <= 100 ? 2 : 3; };
  // gross dies per wafer with edge loss and scribe lanes: N = π(d/2)²/A' − πd/√(2A'), d = usable diameter
  CT.diesPerWafer = function (waferMM, areaMM2) {
    var d = waferMM - 2 * CT.edgeExclusion(waferMM);
    var side = Math.sqrt(areaMM2) + CT.SCRIBE_MM, A = side * side;
    var n = Math.PI * Math.pow(d / 2, 2) / A - Math.PI * d / Math.sqrt(2 * A);
    return Math.max(1, Math.floor(n));
  };
  // Murphy's yield model: Y = ((1 − e^(−AD)) / AD)², A in cm²
  CT.murphyYield = function (areaMM2, d0) {
    var ad = areaMM2 / 100 * d0;
    if (ad < 1e-6) return 1;
    var q = (1 - Math.exp(-ad)) / ad;
    return q * q;
  };
  CT.packageCost = function (pkg, yf) {
    var age = Math.max(0, yf - pkg.year);
    return pkg.cost * (0.4 + 0.6 * Math.exp(-age / 10));
  };
  CT.TEST_SHARE = 0.2;
  CT.maxFreq = function (node, trans) { return node.fmax * trans.fm; };

  // yield & cost for a stored spec at a given time (used monthly for products → costs fall as process matures)
  CT.yieldAndCost = function (spec, yf, waferMM) {
    var node = CT.nodeById(spec.node), trans = CT.transById(spec.trans), pkg = CT.pkgById(spec.pkg);
    var r = spec.freq / CT.maxFreq(node, trans);
    var chiplets = pkg.chiplet ? 4 : 1;
    var effArea = spec.area / chiplets;
    var y = CT.murphyYield(effArea, CT.defectDensity(node, yf));
    // speed binning: parts that must hit the top of the frequency range fall out
    if (r > 0.9) y *= Math.max(0.2, 1 - 0.105 * (Math.min(r, 1) - 0.9) * 10);
    if (r > 1) y *= Math.exp(-(r - 1) * 3.2);
    y = CT.clamp(y, 0.01, 0.99);
    var wmm = waferMM || node.wafer;
    var dies = CT.diesPerWafer(wmm, effArea);
    var dpw = Math.max(1, Math.floor(dies / chiplets)); // chip sets per wafer
    var wc = CT.waferCost(node, yf);
    var die = wc / (dpw * y);
    var atp = CT.packageCost(pkg, yf) + CT.TEST_SHARE * die + (pkg.chiplet ? 0.1 * die : 0);
    return { yield: y, dpw: dpw, waferCost: wc, dieCost: die, atp: atp, unitCost: die + atp, goodPerWafer: dpw * y,
      d0: CT.defectDensity(node, yf) };
  };

  // spec: {node, trans, pkg, freq, area, cores, l1, l2, l3, smt, arch:[ids]}
  CT.evalDesign = function (spec, yf, waferMM) {
    var node = CT.nodeById(spec.node), trans = CT.transById(spec.trans), pkg = CT.pkgById(spec.pkg);
    var errors = [], warns = [];
    var cores = Math.max(1, spec.cores | 0);
    var area = CT.clamp(spec.area, 2, pkg.maxArea);
    var fmax = CT.maxFreq(node, trans);
    var freq = Math.max(0.05, spec.freq);
    var r = freq / fmax;
    var arch = spec.arch || [];
    var archPow = 0;
    arch.forEach(function (id) { var a = CT.archById(id); if (a) archPow += a.pow || 0; });
    var smt = !!spec.smt && arch.indexOf('smt') >= 0;

    var T = area * node.density;
    var cacheKB = (spec.l1 + spec.l2) * cores + spec.l3;
    var cacheT = cacheKB * KB_TRANSISTORS;
    if (cacheT > 0.85 * T) errors.push('cacheTooBig');
    var logicT = Math.max(1, T - cacheT);
    var perCore = logicT / cores;
    if (perCore < 1500) errors.push('coreTooSmall');
    if (cores > pkg.maxCores) errors.push('tooManyCores');

    // IPC: weak growth with raw logic per core; the big steps come from microarchitecture features,
    // each of which needs enough transistors per core to pay off (pipelining ~100k, superscalar ~1M, OoO ~3M)
    var pc = Math.max(perCore, 300);
    var ipcBase = 0.12 * Math.pow(Math.min(pc, 3e6) / 2300, 0.12);
    if (pc > 3e6) ipcBase *= Math.pow(pc / 3e6, 0.12);
    var archMult = 1;
    arch.forEach(function (id) { var a = CT.archById(id); if (a && a.ipc) archMult *= Math.pow(1 + a.ipc, Math.min(1, pc / (a.reqT || 1))); });
    var ipcCore = ipcBase * archMult;
    var cacheBoost = 1 + 0.22 * (1 - Math.exp(-spec.l1 / 8)) + 0.18 * (1 - Math.exp(-spec.l2 / 256)) + 0.14 * (1 - Math.exp(-spec.l3 / 4096));
    var ipc = ipcCore * cacheBoost;
    var memCap = 3 + 3 * spec.l1 + 1.2 * spec.l2 + 0.12 * spec.l3;
    var memPenalty = freq > memCap ? 1 / (1 + 0.5 * (freq - memCap) / memCap) : 1;
    if (memPenalty < 0.75) warns.push('memWall');
    var coreScale = cores / (1 + 0.012 * (cores - 1)); // Amdahl-style scaling
    var smtMult = smt ? 1.22 : 1;
    var perf = freq * ipc * memPenalty * coreScale * smtMult; // MIPS

    var activeT = logicT + cacheT * 0.15;
    var dyn = activeT * freq * node.kPow * trans.pm;
    var vmult = 1;
    if (r > 0.85) vmult += 4 * Math.pow(r - 0.85, 2);
    if (r > 1) vmult += 3 * (r - 1);
    var power = dyn * vmult * (1 + trans.leak) * (1 + archPow) * (smt ? 1.08 : 1);
    power = Math.max(power, 0.05);
    var temp = 25 + power * pkg.rth;
    if (power > pkg.maxPow) { temp += (power - pkg.maxPow) * pkg.rth * 0.5; warns.push('pkgPower'); }
    if (r > 1) warns.push('overclock');

    var yc = CT.yieldAndCost({ node: spec.node, trans: spec.trans, pkg: spec.pkg, freq: freq, area: area }, yf, waferMM);
    if (yc.yield < 0.4) warns.push('lowYield');
    if (temp >= CT.HEAT.l1) warns.push(temp >= CT.HEAT.l3 ? 'heat3' : temp >= CT.HEAT.l2 ? 'heat2' : 'heat1');

    // design cost: node reference (IBS-style cost of a ~100 mm² chip, 2026 $) scaled by complexity
    var cx = Math.log(Math.max(T, 1000)) / Math.LN10;
    var tRef = node.density * 100;
    var rdCost = node.designRef * Math.pow(T / tRef, 0.45) * (1 + 0.04 * (cores - 1)) * (1 + 0.03 * arch.length) * (1 + 0.05 * (spec.l3 > 0) + 0.03 * (spec.l2 > 0));
    // design time (compressed for play): ~6–8 months for a 4004-class chip, up to ~2 years for a modern SoC
    var rdDays = Math.min(720, Math.round(170 + 48 * Math.max(0, cx - 3.3) + 4 * Math.sqrt(cores - 1) * 3 + 5 * arch.length));

    return {
      transistors: T, perf: perf, ipc: ipc * memPenalty * smtMult, power: power, temp: temp,
      yield: yc.yield, unitCost: yc.unitCost, dpw: yc.dpw, waferCost: yc.waferCost, dieCost: yc.dieCost, atp: yc.atp, d0: yc.d0,
      rdCost: rdCost, rdDays: rdDays, fmax: fmax, freqRatio: r, memPenalty: memPenalty,
      errors: errors, warns: warns, segment: CT.bestSegment(perf, yf), suggestedPrice: CT.suggestPrice(perf, yc.unitCost, yf)
    };
  };

  CT.HEAT = { l1: 90, l2: 105, l3: 120 };

  CT.bestSegment = function (perf, yf) {
    var fr = CT.frontier(yf), best = 0, bd = 1e9;
    CT.SEGMENTS.forEach(function (s, i) {
      var d = Math.abs(Math.log(perf / (fr * s.perfRel)));
      if (d < bd) { bd = d; best = i; }
    });
    return CT.SEGMENTS[best].id;
  };
  CT.segById = function (id) { for (var i = 0; i < CT.SEGMENTS.length; i++) if (CT.SEGMENTS[i].id === id) return CT.SEGMENTS[i]; return CT.SEGMENTS[0]; };
  CT.suggestPrice = function (perf, unitCost, yf) {
    var seg = CT.segById(CT.bestSegment(perf, yf));
    var pr = perf / (CT.frontier(yf) * seg.perfRel);
    var p = CT.segAnchor(seg, yf) * Math.pow(CT.clamp(pr, 0.4, 2.5), 0.5);
    return Math.max(p, unitCost * 1.4);
  };
})(typeof window !== 'undefined' ? window : globalThis);
(function (G) {
  'use strict';
  var CT = G.CT;
  // best researched tech + a sensible starting configuration (used for the design form defaults)
  CT.bestTech = function (S) {
    var node = CT.NODES[0], trans = CT.TRANSISTORS[0], pkg = CT.PACKAGES[0];
    CT.NODES.forEach(function (n) { if (S.researched.node[n.id]) node = n; });
    CT.TRANSISTORS.forEach(function (t) { if (S.researched.trans[t.id]) trans = t; });
    CT.PACKAGES.forEach(function (p) { if (S.researched.pkg[p.id]) pkg = p; });
    return { node: node, trans: trans, pkg: pkg };
  };
  CT.defaultSpec = function (S) {
    var b = CT.bestTech(S);
    return { name: '', brand: '', node: b.node.id, trans: b.trans.id, pkg: b.pkg.id,
      freq: +(CT.maxFreq(b.node, b.trans) * 0.9).toPrecision(3), area: Math.min(12, b.pkg.maxArea), cores: 1, l1: 0, l2: 0, l3: 0, smt: false };
  };
})(typeof window !== 'undefined' ? window : globalThis);
