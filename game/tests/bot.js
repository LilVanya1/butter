// A simple scripted player used by the automated tests (works in Node and in the browser).
(function (G) {
  'use strict';
  G.makeBot = function (CT, S, mode) {
    var lastDesign = -9999, flip = 0;
function bestDesign(S, kind) {
  var yf = CT.yf(S), b = CT.bestTech(S), w = CT.waferSize(S);
  var best = null, bestScore = -1;
  var areas = [6, 10, 15, 20, 30, 40, 60, 80, 100, 130, 160, 200, 260, 320, 420, 500, 650, 900, 1200];
  var l1s = [0, 1, 8, 32, 64], l2s = S.researched.node[CT.NODES[CT.L2_MIN_NODE].id] ? [0, 256, 1024] : [0];
  var l3s = S.researched.node[CT.NODES[CT.L3_MIN_NODE].id] ? [0, 8192, 32768] : [0];
  var cs = [1, 2, 4, 8, 16, 32, 64].filter(function (c) { return c <= b.pkg.maxCores; });
  var fr = CT.frontier(yf);
  var pkgs = CT.PACKAGES.filter(function (p) { return S.researched.pkg[p.id]; }).slice(-2);
  pkgs.forEach(function (pk) {
  var cs = [1, 2, 4, 8, 16, 32, 64].filter(function (c) { return c <= pk.maxCores; });
  areas.forEach(function (a) {
    if (a > pk.maxArea) return;
    if (kind === 'budget' && a > 60) return;
    [0.6, 0.75, 0.9, 1.0].forEach(function (fq) {
      cs.forEach(function (c) { l1s.forEach(function (l1) { l2s.forEach(function (l2) { l3s.forEach(function (l3) {
        var spec = { node: b.node.id, trans: b.trans.id, pkg: pk.id, freq: CT.maxFreq(b.node, b.trans) * fq, area: a, cores: c, l1: l1, l2: l2, l3: l3, smt: !!S.researched.arch.smt, arch: CT.archList(S) };
        var e = CT.evalDesign(spec, yf, w);
        if (e.errors.length || e.temp > 85 || e.yield < 0.35) return;
        var sc = kind === 'budget' ? Math.min(e.perf / (fr * 0.25), 1.5) / e.unitCost : e.perf / Math.pow(e.unitCost, 0.3);
        if (sc > bestScore) { bestScore = sc; best = spec; }
      }); }); }); });
    });
  });
  });
  return best;
}

function act() {
  var c = S.company;
  if (mode === 'passive') return;
  if (mode === 'naive') { // researches the cheapest thing and launches the default design every two years
    var cn = [];
    ['node', 'trans', 'pkg', 'arch'].forEach(function (cat) { ({ node: CT.NODES, trans: CT.TRANSISTORS, pkg: CT.PACKAGES, arch: CT.ARCH })[cat].forEach(function (it) { var inf = CT.researchInfo(S, cat, it.id); if (inf.can && c.cash > inf.cost * 2) cn.push([cat, it.id, inf.cost]); }); });
    cn.sort(function (a, b) { return a[2] - b[2]; }); if (cn.length) CT.startResearch(S, cn[0][0], cn[0][1]);
    if (S.day - lastDesign > 730) { var r0 = CT.startDesign(S, Object.assign(CT.defaultSpec(S), { name: 'N-' + S.day })); if (r0.ok) lastDesign = S.day; }
    return;
  }
  if (mode === 'default') { if (S.day === 1) CT.startDesign(S, Object.assign(CT.defaultSpec(S), { name: 'NOVA-1' })); return; }
  // research: cheapest available first if affordable
  var cands = [];
  ['node', 'trans', 'pkg', 'arch'].forEach(function (cat) {
    var list = { node: CT.NODES, trans: CT.TRANSISTORS, pkg: CT.PACKAGES, arch: CT.ARCH }[cat];
    list.forEach(function (it) { var inf = CT.researchInfo(S, cat, it.id); if (inf.can && c.cash > inf.cost * 1.6 + 2.5e6) cands.push([cat, it.id, inf.cost]); });
  });
  cands.sort(function (a, b) { return a[2] - b[2]; });
  if (cands.length) CT.startResearch(S, cands[0][0], cands[0][1]);
  // design every ~1.3 years, alternating flagship / budget
  if (S.projects.length < 2 && S.day - lastDesign > 450) {
    var kind = flip++ % 2 ? 'budget' : 'flag';
    var sp = bestDesign(S, kind);
    if (sp) { sp.name = 'NOVA-' + (S.stats.cpusDeveloped + 1); var r = CT.startDesign(S, sp); if (r.ok) lastDesign = S.day; }
  }
  // fab: expand if busy
  var util = (S.fab.used || 0) / S.fab.lines;
  if (util > 0.9 && c.cash > CT.lineCost(S) * 3 + 8e6) CT.expandFab(S, Math.max(1, Math.round(S.fab.lines * 0.25)));
  else if (util < 0.45 && S.fab.lines > 6 && S.day > 2000) CT.sellFab(S, Math.floor(S.fab.lines * 0.15));
  // reprice every quarter like a sensible player
  if (S.day % 90 < 30) S.products.forEach(function (p) { if (p.status === 'sale') CT.setPrice(S, p.id, CT.bestPrice(S, p, p.price)); });
  // discontinue products with tiny sales when we have newer ones
  var sale = S.products.filter(function (p) { return p.status === 'sale'; });
  if (sale.length > 4) CT.discontinue(S, sale[0].id);
  // marketing when rich
  if (!S.campaign && c.cash > 40e6) { var ms = CT.MARKETING.filter(function (m) { return CT.year(S) >= m.year && CT.campaignCost(S, m) < c.cash * 0.05; }); if (ms.length) CT.startCampaign(S, ms[ms.length - 1].id); }
  // finance
  if (c.cash < 1.6e6) CT.takeLoan(S, Math.min(CT.loanLimit(S) - c.debt, 8e6));
  if (c.debt > 0 && c.cash > c.debt * 3) CT.repayLoan(S, c.debt);
}

    return act;
  };
})(typeof window !== 'undefined' ? window : globalThis);
