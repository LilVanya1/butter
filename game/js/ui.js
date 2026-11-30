/* Chip Tycoon — UI rendering for all game tabs. */
(function (G) {
  'use strict';
  var CT = G.CT, t = CT.t;
  var UI = CT.UI = { tab: 'overview', chartRange: 'all', newsFilter: 'all', prodFilter: 'all', marketSeg: 'all', draft: null };

  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  UI.esc = esc;
  var M = CT.fmtMoney, N = CT.fmtNum, P = CT.fmtPerf;
  function card(title, body, extra) { return '<section class="card ' + (extra || '') + '">' + (title ? '<h2>' + title + '</h2>' : '') + body + '</section>'; }
  function kpi(label, value, cls) { return '<div class="kpi ' + (cls || '') + '"><span>' + label + '</span><b>' + value + '</b></div>'; }
  function bar(frac, cls) { return '<div class="bar ' + (cls || '') + '"><i style="width:' + CT.clamp(frac * 100, 0, 100).toFixed(1) + '%"></i></div>'; }
  function btn(label, act, attrs, cls) { return '<button class="btn ' + (cls || '') + '" data-act="' + act + '" ' + (attrs || '') + '>' + label + '</button>'; }
  function colorOf(S, id) { if (id === 'you') return CT.logoColor(S.company.logo); var r = S.rivals.filter(function (x) { return x.id === id; })[0]; return r ? r.color : '#888'; }
  UI.colorOf = colorOf;
  // ids of rivals worth drawing in charts: on the market now, or with any share in the recorded history
  function chartIds(S, hist) {
    return ['you'].concat(S.rivals.filter(function (r) {
      if (CT.rivalActive(r)) return true;
      if (!CT.rivalVisible(r)) return false;
      return (hist || []).some(function (h) { var sh = h.seg ? h.seg : null; if (sh) { for (var k in sh) if ((sh[k] || {})[r.id]) return true; return false; } return h.share && h.share[r.id]; });
    }).map(function (r) { return r.id; }));
  }
  UI.chartIds = chartIds;
  function kb(v) { return v >= 1024 ? (v / 1024).toFixed(v % 1024 ? 1 : 0).replace(/\.0$/, '') + (CT.lang === 'en' ? 'M' : 'М') : v + (CT.lang === 'en' ? 'K' : 'К'); }
  // real specs of a scripted historical chip
  CT.histSpec = function (c) {
    var st = CT.histStats(c), en = CT.lang === 'en';
    return {
      year: c.y, node: c.nm >= 1000 ? (c.nm / 1000) + (en ? ' µm' : ' мкм') : c.nm + (en ? ' nm' : ' нм'),
      trans: c.T ? N(c.T) : '≈' + N(st.T), die: c.die ? c.die + ' mm²' : '≈' + Math.round(st.die) + ' mm²',
      clock: c.mhz >= 1000 ? (c.mhz / 1000).toFixed(2).replace(/\.?0+$/, '') + (en ? ' GHz' : ' ГГц') : c.mhz + (en ? ' MHz' : ' МГц'),
      cores: c.cores + '/' + c.thr,
      cache: [c.l1 ? 'L1 ' + kb(c.l1) + (c.cores > 1 ? '×' + c.cores : '') : '', c.l2 ? 'L2 ' + kb(c.l2) : '', c.l3 ? 'L3 ' + kb(c.l3) : ''].filter(Boolean).join(' · ') || '—',
      tdp: c.tdp + ' W', price: M(st.price2026), nominal: '$' + N(c.price), perf: P(st.perf), est: c.flags.indexOf('p') >= 0 || c.flags.indexOf('s') >= 0
    };
  };
  function specTitle(c) {
    var x = CT.histSpec(c);
    return c.ref + ' — ' + x.year + ', ' + x.node + ', ' + x.trans + ' tr, ' + x.die + ', ' + x.clock + ', ' + x.cores + ', ' + x.cache + ', TDP ' + x.tdp + ', ' + x.nominal + ' (' + x.price + ' 2026)';
  }
  function rivalStatus(S, r) {
    if (r.hist && r.entered === false) return '<span class="badge">' + t('statusSoon', { y: Math.floor(r.enter) }) + '</span>';
    if (r.exited) return '<span class="badge b-recalled">' + t('statusLeft', { y: Math.floor(r.exit), why: t('why_' + (r.why || 'fade'), { by: r.by ? CT.rivalName(S, r.by) : '' }) }) + '</span>';
    if (r.dead) return '<span class="badge b-recalled">' + t('bankruptTag') + '</span>';
    return '';
  }

  // ------------------------------------------------------------ logo
  CT.logoColor = function (l) { return 'hsl(' + l.h + ',' + l.s + '%,' + l.l + '%)'; };
  CT.logoSVG = function (logo, size, letter) {
    var c = CT.logoColor(logo), s = size || 40, sh = '';
    switch (logo.shape) {
      case 'circle': sh = '<circle cx="50" cy="50" r="44" fill="' + c + '"/>'; break;
      case 'square': sh = '<rect x="8" y="8" width="84" height="84" rx="14" fill="' + c + '"/>'; break;
      case 'diamond': sh = '<polygon points="50,4 96,50 50,96 4,50" fill="' + c + '"/>'; break;
      case 'triangle': sh = '<polygon points="50,6 96,90 4,90" fill="' + c + '"/>'; break;
      case 'chip':
        sh = '<rect x="22" y="22" width="56" height="56" rx="6" fill="' + c + '"/>';
        for (var i = 0; i < 4; i++) { var p = 30 + i * 13; sh += '<rect x="' + (p - 2) + '" y="8" width="5" height="14" fill="' + c + '"/><rect x="' + (p - 2) + '" y="78" width="5" height="14" fill="' + c + '"/><rect x="8" y="' + (p - 2) + '" width="14" height="5" fill="' + c + '"/><rect x="78" y="' + (p - 2) + '" width="14" height="5" fill="' + c + '"/>'; }
        break;
      default: sh = '<polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="' + c + '"/>';
    }
    var txt = letter ? '<text x="50" y="' + (logo.shape === 'triangle' ? 74 : 63) + '" text-anchor="middle" font-size="36" font-weight="700" font-family="system-ui,sans-serif" fill="' + (logo.l > 62 ? '#111' : '#fff') + '">' + esc(letter) + '</text>' : '';
    return '<svg class="logo" width="' + s + '" height="' + s + '" viewBox="0 0 100 100">' + sh + txt + '</svg>';
  };

  // ------------------------------------------------------------ top bar
  UI.renderTop = function (S) {
    var net = CT.monthlyNet(S);
    var el = document.getElementById('topstats');
    el.innerHTML =
      '<div class="brandmini">' + CT.logoSVG(S.company.logo, 26, S.company.name[0]) + '<b>' + esc(S.company.name) + '</b></div>' +
      stat(t('date'), CT.fmtDate(S.day)) + stat(t('cash'), M(S.company.cash), S.company.cash < 0 ? 'neg' : '') +
      stat(t('monthlyNet'), M(net), net < 0 ? 'neg' : 'pos') + stat(t('debt'), S.company.debt > 0 ? M(S.company.debt) : '—') +
      stat(t('cpus'), S.products.filter(function (p) { return p.status === 'sale'; }).length) + stat(t('valuation'), M(CT.valuation(S))) +
      stat(t('capacity'), N(CT.capacity(S)) + ' ' + t('wafersMo'));
    function stat(l, v, c) { return '<div class="stat"><span>' + l + '</span><b class="' + (c || '') + '">' + v + '</b></div>'; }
  };

  // ------------------------------------------------------------ tabs
  UI.TABS = ['overview', 'research', 'design', 'progress', 'products', 'market', 'marketing', 'factory', 'finance', 'news'];
  UI.renderTabs = function (S) {
    document.getElementById('tabs').innerHTML = UI.TABS.map(function (k) {
      var badge = k === 'progress' && S.projects.length ? ' <em>' + S.projects.length + '</em>' : k === 'research' && S.researching.length ? ' <em>' + S.researching.length + '</em>' : '';
      return '<button class="tab' + (UI.tab === k ? ' active' : '') + '" data-act="tab" data-id="' + k + '">' + t('tab_' + k) + badge + '</button>';
    }).join('');
  };
  UI.render = function (S) {
    var el = document.getElementById('content');
    var fn = UI['tab_' + UI.tab];
    el.innerHTML = fn ? fn(S) : '';
    if (UI['after_' + UI.tab]) UI['after_' + UI.tab](S);
  };

  // ------------------------------------------------------------ alerts
  UI.alerts = function (S) {
    var a = [], c = S.company;
    if (c.cash < 0) a.push(['bad', t('al_negative', { d: 60 - S.negDays })]);
    var net = CT.monthlyNet(S);
    if (S.months.length && net < 0) a.push(['warn', t('al_loss', { v: M(-net) })]);
    var sale = S.products.filter(function (p) { return p.status === 'sale'; });
    if (!sale.length && !S.projects.length) a.push(['warn', t('al_noproduct')]);
    sale.forEach(function (p) {
      if (p.invWarn) a.push(['warn', t('al_inv', { name: esc(p.name) })]);
      if (p.temp >= CT.HEAT.l1) a.push([p.temp >= CT.HEAT.l3 ? 'bad' : 'warn', t('al_hot', { name: esc(p.name), t: Math.round(p.temp) })]);
    });
    var used = S.fab.used || 0;
    if (sale.length && used >= S.fab.lines * 0.98 && sale.some(function (p) { return p.stock < p.avgSales * 10; })) a.push(['warn', t('al_full')]);
    if (sale.length) {
      var best = Math.max.apply(null, sale.map(function (p) { return p.perf; }));
      var fr = CT.frontier(CT.yf(S));
      if (best < fr * 0.35) a.push(['warn', t('al_old', { x: (fr / best).toFixed(1) })]);
    }
    return a;
  };

  // ------------------------------------------------------------ overview
  UI.tab_overview = function (S) {
    var c = S.company, al = UI.alerts(S);
    var head = '<div class="company-head">' + CT.logoSVG(c.logo, 64, c.name[0]) + '<div><h1>' + esc(c.name) + '</h1><p>' + esc(c.founder) + ' · ' + t(S.difficulty) + ' · ' + t('founded') + ' 1971</p>' +
      '<div class="brandrow">' + t('brandLevel') + ': <b>' + c.brand.toFixed(0) + '/100</b>' + bar(c.brand / 100) + '</div></div></div>';
    var k = '<div class="kpis">' + kpi(t('cash'), M(c.cash), c.cash < 0 ? 'neg' : '') + kpi(t('monthlyNet'), M(CT.monthlyNet(S)), CT.monthlyNet(S) < 0 ? 'neg' : 'pos') +
      kpi(t('valuation'), M(CT.valuation(S))) + kpi(t('score'), N(CT.score(S))) + kpi(t('cpusSold'), N(S.stats.cpusSold)) + kpi(t('frontierPerf'), P(CT.frontier(CT.yf(S)))) + '</div>';
    var alerts = al.length ? '<ul class="alerts">' + al.map(function (x) { return '<li class="' + x[0] + '">' + x[1] + '</li>'; }).join('') + '</ul>' : '<p class="muted">' + t('noAlerts') + '</p>';
    var proj = S.projects.length ? S.projects.map(function (p) { return '<div class="mini-proj"><b>' + esc(p.name) + '</b> ' + bar(p.progress / p.days) + ' <span>' + Math.floor(p.progress / p.days * 100) + '%</span></div>'; }).join('') : '<p class="muted">' + t('none') + '</p>';
    var res = S.researching.map(function (r) { return '<div class="mini-proj"><b>' + CT.techName(r.cat, r.id) + '</b> ' + bar(r.progress / r.days, 'violet') + ' <span>' + Math.floor(r.progress / r.days * 100) + '%</span></div>'; }).join('');
    var sale = S.products.filter(function (p) { return p.status === 'sale'; });
    var best = sale.slice().sort(function (a, b) { return (b.avgSales * b.price) - (a.avgSales * a.price); })[0];
    var bestH = best ? '<div class="bestprod"><b>' + esc(best.name) + '</b> ' + badgesHTML(S, best) + '<p>' + P(best.perf) + ' · ' + M(best.price) + ' · ' + t('salesDay') + ': ' + N(best.avgSales) + '</p></div>' : '<p class="muted">' + t('none') + '</p>';
    var ev = S.events.map(function (e) { var w = e.x ? null : CT.WORLD_EVENTS[e.i]; return '<li>' + esc(w ? (CT.lang === 'en' ? w.en : w.ru) : t('x86ev_' + e.x)) + ' <span class="muted">(' + Math.ceil((e.until - S.day) / 30) + ' ' + (CT.lang === 'en' ? 'mo' : 'мес.') + ')</span></li>'; }).join('');
    var nw = S.news.slice(0, 8).map(newsLine.bind(null, S)).join('');
    return '<div class="grid2">' + card('', head + k) + card(t('alerts'), alerts) + '</div>' +
      '<div class="grid3">' + card(t('activeProjects'), proj + res) + card(t('bestProduct'), bestH) + card(t('marketShare'), '<canvas id="ov-share" class="chart small"></canvas>') + '</div>' +
      (ev ? card(t('worldEvents'), '<ul class="plain">' + ev + '</ul>') : '') + card(t('recentNews'), '<ul class="newslist">' + nw + '</ul>');
  };
  UI.after_overview = function (S) {
    var tot = {}, all = 0;
    CT.SEGMENTS.forEach(function (seg) { var s = S.lastShares[seg.id] || {}; Object.keys(s).forEach(function (k) { tot[k] = (tot[k] || 0) + s[k] * seg.share; all += s[k] * seg.share; }); });
    var items = ['you'].concat(S.rivals.filter(CT.rivalActive).map(function (r) { return r.id; })).map(function (id) { return { label: id === 'you' ? t('you') : CT.rivalName(S, id), color: colorOf(S, id), value: tot[id] || 0 }; });
    CT.Charts.donut(document.getElementById('ov-share'), items, { empty: t('noData') });
  };

  function newsLine(S, n) {
    return '<li class="n-' + n.t + '"><span class="nd">' + CT.fmtDate(n.day) + '</span> ' + esc(CT.newsText(S, n)) + '</li>';
  }
  UI.newsLine = newsLine;

  // ------------------------------------------------------------ research
  UI.tab_research = function (S) {
    var lm = CT.labMult(S);
    var top = card(t('rdDept'), '<div class="row"><label>' + t('rdBudget') + '</label><input type="number" min="0" step="10000" id="rd-budget" value="' + S.company.rdBudget + '"> ' +
      btn(t('update'), 'rdBudget', '', 'primary') + '<span class="muted">' + t('rdHint', { m: lm.toFixed(2) }) + '</span></div>' +
      (S.researching.length ? '<h3>' + t('activeResearch') + ' · ' + t('slots', { n: S.researching.length }) + '</h3>' + S.researching.map(function (r) {
        return '<div class="mini-proj"><b>' + CT.techName(r.cat, r.id) + '</b>' + bar(r.progress / r.days, 'violet') + '<span>' + Math.ceil((r.days - r.progress) / lm) + ' ' + t('days') + '</span></div>';
      }).join('') : ''));
    function section(cat, list) {
      return card(t('cat_' + cat), list.map(function (it) {
        var inf = CT.researchInfo(S, cat, it.id), status, info = '';
        if (cat === 'node') info = t('nodeInfo', { d: N(it.density), f: CT.fmtFreq(it.fmax), w: it.wafer, v: it.vdd, c: M(it.waferPrice) });
        if (cat === 'trans') info = t('transInfo', { f: it.fm, p: it.pm });
        if (cat === 'pkg') info = t('pkgInfo', { a: it.maxArea, p: it.maxPow, c: it.maxCores });
        if (cat === 'arch') info = (CT.lang === 'en' ? it.descEn : it.desc) + (it.ipc ? ' · ×' + (1 + it.ipc).toFixed(2) + ' IPC (≥' + CT.fmtNum(it.reqT) + ' tr/core)' : '') + (it.smt ? ' · +' + Math.round(it.smt * 100) + '%' : '');
        if (inf.done) status = '<span class="chip ok">' + t('unlocked') + '</span>';
        else if (inf.active) { var r = S.researching.filter(function (x) { return x.cat === cat && x.id === it.id; })[0]; status = '<span class="chip violet">' + t('researching') + ' ' + Math.floor(r.progress / r.days * 100) + '%</span>'; }
        else status = '<span class="chip year">' + t('unlocksIn', { y: it.year }) + '</span>';
        var reason = '';
        if (!inf.done && !inf.active && inf.reason && inf.reason !== 'year') {
          reason = inf.reason === 'node' ? t('r_node', { n: CT.techName('node', CT.NODES[it.minNode].id) }) : inf.reason === 'prereq' && cat === 'arch' ? t('r_req', { n: CT.techName('arch', it.req) }) : t('r_' + inf.reason);
          reason = '<span class="muted small">' + reason + '</span>';
        }
        var action = inf.done || inf.active ? '' : '<button class="btn ' + (inf.can ? 'primary' : '') + '" data-act="research" data-cat="' + cat + '" data-id="' + it.id + '"' + (inf.can ? '' : ' disabled') + '>' + t('research') + ' ' + M(inf.cost) + ' · ' + Math.ceil(inf.days / lm) + ' ' + t('days') + '</button>';
        return '<div class="techrow ' + (inf.done ? 'done' : inf.can ? 'can' : '') + '"><div><b>' + CT.techName(cat, it.id) + '</b> ' + status + ' <span class="muted small">' + info + '</span> ' + reason + '</div>' + action + '</div>';
      }).join(''));
    }
    var b = CT.bestTech(S);
    var caps = card(t('capSummary'), '<p>' + t('cat_node') + ': <b>' + CT.techName('node', b.node.id) + '</b> · ' + t('cat_trans') + ': <b>' + CT.techName('trans', b.trans.id) + '</b> · ' + t('cat_pkg') + ': <b>' + b.pkg.name + '</b> · ' + t('cat_arch') + ': <b>' +
      (CT.archList(S).map(function (id) { return CT.techName('arch', id); }).join(', ') || t('none')) + '</b> · ' + t('waferSize') + ': <b>' + CT.waferSize(S) + ' mm</b></p>');
    return top + caps + section('node', CT.NODES) + section('trans', CT.TRANSISTORS) + section('pkg', CT.PACKAGES) + section('arch', CT.ARCH);
  };

  // ------------------------------------------------------------ design
  function nearestIdx(arr, v) { var b = 0; arr.forEach(function (x, i) { if (Math.abs(x - v) < Math.abs(arr[b] - v)) b = i; }); return b; }
  UI.ensureDraft = function (S) {
    var d = UI.draft;
    if (!d || !S.researched.node[d.node] || !S.researched.trans[d.trans] || !S.researched.pkg[d.pkg]) d = UI.draft = CT.defaultSpec(S);
    if (!d.name) d.name = 'NOVA-' + (S.stats.cpusDeveloped + S.projects.length + 1);
    return d;
  };
  UI.tab_design = function (S) {
    var d = UI.ensureDraft(S);
    function opts(list, cat, cur) {
      return list.filter(function (x) { return S.researched[cat][x.id]; }).map(function (x) {
        var extra = cat === 'node' ? ' (' + t('frequency').toLowerCase() + ' ≤ ' + CT.fmtFreq(CT.maxFreq(x, CT.transById(d.trans))) + ')' : cat === 'pkg' ? ' (≤ ' + x.maxArea + ' mm², ' + x.maxPow + ' W)' : '';
        return '<option value="' + x.id + '"' + (x.id === cur ? ' selected' : '') + '>' + CT.techName(cat, x.id) + extra + '</option>';
      }).join('');
    }
    var node = CT.nodeById(d.node), tr = CT.transById(d.trans), pk = CT.pkgById(d.pkg);
    var fmax = CT.maxFreq(node, tr);
    var l2ok = node.idx >= CT.L2_MIN_NODE, l3ok = node.idx >= CT.L3_MIN_NODE;
    function slider(id, label, min, max, step, val, out) {
      return '<div class="slider"><label>' + label + '</label><input type="range" id="d-' + id + '" data-input="design" data-key="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"><output id="o-' + id + '">' + out + '</output></div>';
    }
    var fsteps = 200;
    var form = '<div class="row wrap">' +
      '<label>' + t('productName') + '</label><input id="d-name" data-input="dname" value="' + esc(d.name) + '" maxlength="24">' +
      '<label>' + t('brandName') + '</label><input id="d-brand" data-input="dbrand" value="' + esc(d.brand) + '" maxlength="16"></div>' +
      '<div class="row wrap"><label>' + t('processNode') + '</label><select data-input="dsel" data-key="node">' + opts(CT.NODES, 'node', d.node) + '</select>' +
      '<label>' + t('transistor') + '</label><select data-input="dsel" data-key="trans">' + opts(CT.TRANSISTORS, 'trans', d.trans) + '</select>' +
      '<label>' + t('package') + '</label><select data-input="dsel" data-key="pkg">' + opts(CT.PACKAGES, 'pkg', d.pkg) + '</select></div>' +
      slider('freq', t('frequency'), 0, fsteps, 1, Math.round(CT.clamp(d.freq / (fmax * 1.3), 0, 1) * fsteps), CT.fmtFreq(d.freq)) +
      slider('area', t('dieArea'), 2, pk.maxArea, 1, d.area, d.area + ' mm²') +
      slider('cores', t('cores'), 1, pk.maxCores, 1, d.cores, d.cores) +
      slider('l1', t('l1'), 0, CT.L1_STEPS.length - 1, 1, nearestIdx(CT.L1_STEPS, d.l1), CT.fmtKB(d.l1)) +
      (l2ok ? slider('l2', t('l2'), 0, CT.L2_STEPS.length - 1, 1, nearestIdx(CT.L2_STEPS, d.l2), CT.fmtKB(d.l2)) : '<p class="muted small">🔒 ' + t('l2Locked') + '</p>') +
      (l3ok ? slider('l3', t('l3'), 0, CT.L3_STEPS.length - 1, 1, nearestIdx(CT.L3_STEPS, d.l3), CT.fmtKB(d.l3)) : '<p class="muted small">🔒 ' + t('l3Locked') + '</p>') +
      (S.researched.arch.smt ? '<label class="check"><input type="checkbox" data-input="dsmt"' + (d.smt ? ' checked' : '') + '> ' + t('smt') + '</label>' : '<p class="muted small">🔒 ' + t('smtLocked') + '</p>');
    var arch = CT.archList(S), am = 1; arch.forEach(function (id) { am *= 1 + (CT.archById(id).ipc || 0); });
    form += '<p class="archline">' + t('archBonus', { list: arch.map(function (id) { return CT.techName('arch', id); }).join(', ') || t('none'), m: am.toFixed(2) }) + '</p>';
    return card(t('designNew'), form) + card(t('estimated'), '<div id="d-est"></div>') +
      card('', '<div class="row end"><span class="muted small">' + t('designTip') + '</span>' + btn(t('startDesign'), 'startDesign', 'id="d-start"', 'primary big') + '</div>');
  };
  UI.after_design = function (S) { UI.updateDesignEst(S); };
  UI.updateDesignEst = function (S) {
    var d = UI.ensureDraft(S);
    var spec = Object.assign({}, d, { arch: CT.archList(S) });
    if (!S.researched.arch.smt) spec.smt = false;
    var e = CT.evalDesign(spec, CT.yf(S), CT.waferSize(S));
    var heatCls = e.temp >= CT.HEAT.l3 ? 'neg' : e.temp >= CT.HEAT.l1 ? 'warn' : '';
    var fr = CT.frontier(CT.yf(S));
    var html = '<div class="kpis">' + kpi(t('transistors'), N(e.transistors)) + kpi(t('performance'), P(e.perf) + ' <small>(' + (e.perf / fr * 100).toFixed(0) + '%)</small>') + kpi(t('ipc'), e.ipc.toFixed(2)) +
      kpi(t('power'), e.power.toFixed(e.power < 10 ? 2 : 1) + ' W') + kpi(t('heat'), e.temp.toFixed(0) + ' °C', heatCls) + kpi(t('yield'), CT.fmtPct(e.yield), e.yield < 0.4 ? 'neg' : '') +
      kpi(t('unitCost'), M(e.unitCost) + ' <small>(' + t('dieAtp', { d: M(e.dieCost), a: M(e.atp) }) + ')</small>') + kpi(t('dpw'), N(e.dpw)) + kpi('D0', e.d0.toFixed(2) + ' /см²'.replace('см', CT.lang === 'en' ? 'cm' : 'см')) + kpi(t('waferCostK'), M(e.waferCost)) +
      kpi(t('rdCost'), M(e.rdCost)) + kpi(t('rdTime'), e.rdDays + ' ' + t('days')) +
      kpi(t('segment'), CT.segName(e.segment)) + kpi(t('sugPrice'), M(e.suggestedPrice) + ' <small>' + t('nominalHint', { v: M(CT.toNominal(e.suggestedPrice, CT.yf(S))), y: CT.year(S) }) + '</small>') + '</div>' +
      '<p class="muted small">' + t('usd2026Note') + '</p>';
    var w = e.warns.map(function (k) {
      var p = { f: CT.fmtFreq(e.fmax), y: CT.fmtPct(e.yield), p: CT.pkgById(d.pkg).maxPow };
      return '<li class="' + (k === 'heat3' || k === 'lowYield' ? 'bad' : 'warn') + '">⚠ ' + t('w_' + k, p) + '</li>';
    }).concat(e.errors.map(function (k) { return '<li class="bad">⛔ ' + t('e_' + k) + '</li>'; }));
    if (w.length) html += '<ul class="alerts">' + w.join('') + '</ul>';
    var el = document.getElementById('d-est'); if (el) el.innerHTML = html;
    var b = document.getElementById('d-start'); if (b) b.disabled = e.errors.length > 0;
  };
  UI.onDesignInput = function (S, key, raw) {
    var d = UI.ensureDraft(S), node = CT.nodeById(d.node), tr = CT.transById(d.trans), pk = CT.pkgById(d.pkg);
    var v = +raw, out = '';
    if (key === 'freq') { var fm = CT.maxFreq(node, tr) * 1.3; d.freq = Math.max(fm * 0.01, +(fm * v / 200).toPrecision(3)); out = CT.fmtFreq(d.freq); }
    if (key === 'area') { d.area = CT.clamp(v, 2, pk.maxArea); out = d.area + ' mm²'; }
    if (key === 'cores') { d.cores = CT.clamp(v, 1, pk.maxCores); out = d.cores; }
    if (key === 'l1') { d.l1 = CT.L1_STEPS[v]; out = CT.fmtKB(d.l1); }
    if (key === 'l2') { d.l2 = CT.L2_STEPS[v]; out = CT.fmtKB(d.l2); }
    if (key === 'l3') { d.l3 = CT.L3_STEPS[v]; out = CT.fmtKB(d.l3); }
    var o = document.getElementById('o-' + key); if (o) o.textContent = out;
    UI.updateDesignEst(S);
  };
  UI.onDesignSelect = function (S, key, val) {
    var d = UI.ensureDraft(S);
    var oldMax = CT.maxFreq(CT.nodeById(d.node), CT.transById(d.trans));
    var ratio = d.freq / oldMax;
    d[key] = val;
    var nn = CT.nodeById(d.node), pk = CT.pkgById(d.pkg);
    d.freq = +(CT.maxFreq(nn, CT.transById(d.trans)) * Math.min(ratio, 1)).toPrecision(3);
    d.area = Math.min(d.area, pk.maxArea); d.cores = Math.min(d.cores, pk.maxCores);
    if (nn.idx < CT.L2_MIN_NODE) d.l2 = 0;
    if (nn.idx < CT.L3_MIN_NODE) d.l3 = 0;
    UI.render(S);
  };

  // ------------------------------------------------------------ in progress
  UI.tab_progress = function (S) {
    if (!S.projects.length) return card(t('tab_progress'), '<p class="muted">' + t('noProjects') + '</p>');
    var bonus = 1 + 0.25 * Math.min(1, S.company.rdBudget / CT.labRef(S));
    return S.projects.map(function (p) {
      var speed = Math.pow(p.invest, 0.75) * bonus, e = p.est;
      var specLine = CT.techName('node', p.spec.node) + ' · ' + CT.techName('trans', p.spec.trans) + ' · ' + p.spec.pkg + ' · ' + CT.fmtFreq(p.spec.freq) + ' · ' + p.spec.area + ' mm² · ' + p.spec.cores + ' ' + t('cores').toLowerCase();
      return card(esc(p.name) + (p.brand ? ' <span class="muted">' + esc(p.brand) + '</span>' : ''),
        '<p class="muted small">' + specLine + '</p>' +
        '<div class="row">' + t('progress') + ': ' + bar(p.progress / p.days) + ' <b>' + Math.floor(p.progress / p.days * 100) + '%</b> · ' + t('eta', { d: Math.ceil((p.days - p.progress) / speed) }) + ' · ' + t('spent') + ': ' + M(p.spent) + '</div>' +
        '<div class="kpis">' + kpi(t('performance'), P(e.perf)) + kpi(t('power'), e.power.toFixed(1) + ' W') + kpi(t('heat'), e.temp.toFixed(0) + ' °C') + kpi(t('yield'), CT.fmtPct(e.yield)) + kpi(t('unitCost'), M(e.unitCost)) + '</div>' +
        '<div class="slider"><label>' + t('invest') + '</label><input type="range" min="0.25" max="3" step="0.05" value="' + p.invest + '" data-input="invest" data-id="' + p.id + '"><output id="inv-' + p.id + '">' + t('investHint', { m: p.invest.toFixed(2), c: M(p.baseDaily * p.invest), s: speed.toFixed(2) }) + '</output></div>' +
        '<div class="row end">' + btn(t('cancel'), 'cancelProject', 'data-id="' + p.id + '"', 'danger') + '</div>');
    }).join('');
  };

  // ------------------------------------------------------------ products
  function badgesHTML(S, p) {
    return CT.badges(S, p).map(function (b) { return '<span class="badge b-' + b + '">' + t('b_' + b) + '</span>'; }).join(' ');
  }
  UI.tab_products = function (S) {
    var f = UI.prodFilter;
    var list = S.products.filter(function (p) { return f === 'all' || (f === 'sale' ? p.status === 'sale' : p.status !== 'sale'); }).slice().reverse();
    var filt = '<div class="row">' + ['all', 'sale', 'off'].map(function (k) { return '<button class="btn ' + (f === k ? 'primary' : '') + '" data-act="prodFilter" data-id="' + k + '">' + t({ all: 'filterAll', sale: 'filterSale', off: 'filterOff' }[k]) + '</button>'; }).join('') + '</div>';
    if (!S.products.length) return card(t('tab_products'), '<p class="muted">' + t('noProducts') + '</p>');
    var y = CT.year(S);
    return card(t('tab_products'), filt + '<p class="muted small">' + t('cannibal') + '</p>') + list.map(function (p) {
      var margin = p.price > 0 ? (p.price - p.unitCost) / p.price : 0;
      var segs = CT.SEGMENTS.map(function (s) { return CT.segName(s.id) + ' ' + CT.fmtPct((p.seg && p.seg[s.id]) || 0); }).join(' · ');
      var heatFrac = p.temp / CT.HEAT.l3;
      var eff = p.status === 'sale' ? (p.prodLines || 0) : 0;
      var actions = '<div class="pactions"><input type="number" min="0.01" step="any" value="' + Math.round(p.price * 100) / 100 + '" id="price-' + p.id + '" class="w100"' + (p.status === 'recalled' ? ' disabled' : '') + '> ' +
        btn(t('set'), 'setPrice', 'data-id="' + p.id + '"' + (p.status === 'recalled' ? ' disabled' : '')) + ' ' +
        (p.status === 'sale' ? btn('💡', 'optPrice', 'data-id="' + p.id + '" title="' + t('optPrice') + '"') + ' ' : '') +
        (p.status === 'sale' ? btn(t('discontinue'), 'discontinue', 'data-id="' + p.id + '"') : p.status === 'disc' ? btn(t('resume'), 'resume', 'data-id="' + p.id + '"') : '') + ' ' +
        (p.status !== 'sale' ? btn('🗑', 'deleteProduct', 'data-id="' + p.id + '" title="' + t('del') + '"', 'danger') : '') + '</div>';
      return '<section class="card product ' + p.status + '"><div class="phead"><div><b class="pname">' + esc(p.name) + '</b> ' + (p.brand ? '<span class="muted">' + esc(p.brand) + '</span> ' : '') + badgesHTML(S, p) +
        ' <span class="muted small">(' + CT.dateOf(p.launch).y + ', ' + t('age', { y: y - CT.dateOf(p.launch).y }) + ')</span></div>' + actions + '</div>' +
        '<p class="small">' + P(p.perf) + ' · ' + CT.fmtFreq(p.spec.freq) + ' · ' + p.spec.cores + ' ' + t('cores').toLowerCase() + (p.spec.smt ? ' +SMT' : '') + ' · ' + CT.techName('node', p.spec.node) + ' · ' + p.spec.pkg + ' · ' + t('power') + ' ' + p.power.toFixed(1) + ' W · ' + t('yield') + ' <b class="' + (p.yield < 0.4 ? 'neg' : '') + '">' + CT.fmtPct(p.yield) + '</b></p>' +
        '<p class="small">' + t('price') + ' ' + M(p.price) + ' · ' + t('unitCost') + ' ' + M(p.unitCost) + ' · ' + t('margin') + ' <b class="' + (margin < 0 ? 'neg' : 'pos') + '">' + CT.fmtPct(margin) + '</b> · ' + t('stock') + ' ' + N(p.stock) + ' · ' + t('salesDay') + ' ' + N(p.avgSales) + '</p>' +
        '<p class="small">' + t('totalSold') + ' ' + N(p.sold) + ' · ' + t('revenue') + ' ' + M(p.revenue) + ' · ' + t('profit') + ' ' + M(p.profit) + ' · ' + segs + '</p>' +
        '<div class="row small">' + t('temp') + ' <b class="' + (p.temp >= CT.HEAT.l1 ? 'neg' : '') + '">' + p.temp.toFixed(0) + '°C</b> ' + bar(heatFrac, heatFrac > 0.85 ? 'red' : heatFrac > 0.7 ? 'orange' : 'green') + ' <span class="muted">' + p.temp.toFixed(0) + ' / ' + CT.HEAT.l3 + '°C</span></div>' +
        (p.status === 'sale' ? '<div class="row small">' + t('lines') + ' <input type="number" min="0" max="' + S.fab.lines + '" value="' + p.lines + '" class="w70" data-input="lines" data-id="' + p.id + '"> <span class="muted">' + t('linesHint', { e: eff.toFixed(1) }) + '</span></div>' : '') +
        (p.invWarn ? '<p class="warnline">⚠ ' + t('invWarn') + '</p>' : '') + '</section>';
    }).join('');
  };

  // ------------------------------------------------------------ market
  UI.tab_market = function (S) {
    var yf = CT.yf(S), list = CT.offers(S, yf);
    var segs = CT.SEGMENTS.map(function (seg) {
      var rows = list.map(function (o) {
        var w = Math.pow(CT.attract(seg, o, yf), 2.2);
        return { o: o, w: w };
      });
      var W = rows.reduce(function (a, b) { return a + b.w; }, 0);
      rows.sort(function (a, b) { return b.w - a.w; });
      var body = '<p class="muted small">' + t('dailyDemand') + ' ' + N(CT.segDemand(S, seg, yf)) + ' · ' + t('refBudget') + ' ' + M(CT.segAnchor(seg, yf)) + ' · ' + t('targetPerf') + ' ' + P(CT.frontier(yf) * seg.perfRel) + '</p>' +
        '<table><thead><tr><th>' + t('product') + '</th><th>' + t('vendor') + '</th><th>' + t('performance') + '</th><th>' + t('price') + '</th><th>' + t('share') + '</th></tr></thead><tbody>' +
        rows.slice(0, 10).map(function (r) {
          var o = r.o, name = o.owner === 'you' ? o.p.name : o.q.name;
          var tip = o.owner !== 'you' && o.q.hist !== undefined && CT.HIST_CHIPS[o.q.hist] ? ' title="' + esc(specTitle(CT.HIST_CHIPS[o.q.hist])) + '"' : '';
          return '<tr class="' + (o.owner === 'you' ? 'mine' : '') + '"><td' + tip + '>' + esc(name) + (tip ? ' <span class="muted small">ⓘ</span>' : '') + '</td><td><i class="dot" style="background:' + colorOf(S, o.owner) + '"></i>' + (o.owner === 'you' ? t('you') : esc(o.r.name)) + '</td><td>' + P(o.perf) + '</td><td>' + M(o.price) + '</td><td>' + (W > 0 ? CT.fmtPct(r.w / W) : '—') + '</td></tr>';
        }).join('') + '</tbody></table>';
      return card(CT.segName(seg.id), body);
    }).join('');
    var comp = '<table><thead><tr><th>' + t('company') + '</th><th>' + t('cash') + '</th><th>' + t('valuation') + '</th><th>' + t('brand') + '</th><th>' + t('activeProducts') + '</th><th>' + t('latestProduct') + '</th></tr></thead><tbody>' +
      '<tr class="mine"><td><i class="dot" style="background:' + colorOf(S, 'you') + '"></i>' + esc(S.company.name) + '</td><td>' + M(S.company.cash) + '</td><td>' + M(CT.valuation(S)) + '</td><td>' + S.company.brand.toFixed(0) + '</td><td>' + S.products.filter(function (p) { return p.status === 'sale'; }).length + '</td><td>' + (S.products.length ? esc(S.products[S.products.length - 1].name) : '—') + '</td></tr>' +
      S.rivals.filter(CT.rivalVisible).sort(function (a, b) { return (a.dead ? 1 : 0) - (b.dead ? 1 : 0); }).map(function (r) {
        var q = r.products[r.products.length - 1];
        var logo = r.logo ? CT.logoSVG(r.logo, 18, r.name[0]) : '<i class="dot" style="background:' + r.color + '"></i>';
        var yrs = r.hist ? ' <span class="muted small">' + Math.floor(r.enter) + '–' + (r.exit < 9000 ? Math.floor(r.exit) : '') + '</span>' : '';
        return '<tr' + (r.dead ? ' class="muted"' : '') + '><td title="' + esc(r.full || r.name) + '">' + logo + ' ' + esc(r.name) + yrs + ' ' + rivalStatus(S, r) + '</td><td>' + (r.dead ? '—' : M(r.cash)) + '</td><td>' + M(r.dead ? 0 : CT.rivalValuation(S, r)) + '</td><td>' + r.brand.toFixed(0) + '</td><td>' + r.products.length + '</td><td>' + (q ? esc(q.name) + ' (' + P(q.perf) + ', ' + M(q.price) + ')' : '—') + '</td></tr>';
      }).join('') + '</tbody></table>';
    var soon = S.rivals.filter(function (r) { return !CT.rivalVisible(r); }).map(function (r) { return esc(r.name) + ' (' + Math.floor(r.enter) + ')'; });
    if (soon.length) comp += '<p class="muted small">' + t('upcomingRivals') + ': ' + soon.join(', ') + '</p>';
    var lines = '';
    if (S.x86) {
      var xm = CT.x86Mult(S, 1, yf), who = S.rivals.filter(function (r) { return CT.rivalActive(r) && CT.x86Share(S, r.id) > 0; }).map(function (r) { return esc(r.name); });
      if (S.x86.licensed) who.unshift(esc(S.company.name));
      var X = S.x86, open = CT.x86OpenRoute(S, yf), lic = '';
      if (X.licensed) {
        lic += '<p class="pos">' + t('x86Have_' + X.route, { m: CT.x86Mult(S, X.share, yf).toFixed(2), r: Math.round((X.royalty || 0) * 100) }) + '</p>';
        if (X.route === 'clone' && X.suit && !X.suit.done) lic += '<p class="warnline">⚖ ' + t('x86SuitNow', { n: (X.suit.n || 0) + 1, m: Math.max(1, Math.ceil((X.suit.verdict - S.day) / 30)), c: M(CT.x86Route('clone').legalM) }) + '</p>';
      }
      lic += '<table class="small"><tbody>' + CT.X86_ROUTES.map(function (r) {
        var st = (X.failed || []).indexOf(r.id) >= 0 ? '<span class="neg">' + t('x86StFailed') + '</span>' :
          X.licensed && X.route === r.id ? '<span class="pos">' + t('x86StYours') + '</span>' :
          open && open.id === r.id ? btn(t('x86Do_' + r.id, { fee: M(r.fee) }), 'licenseX86', S.company.cash >= r.fee ? '' : 'disabled', 'primary') :
          yf >= r.to ? '<span class="muted">' + t('x86StClosed') + '</span>' : X.licensed ? '<span class="muted">—</span>' : '<span class="muted">' + t('x86StSoon', { y: Math.floor(r.from) }) + '</span>';
        return '<tr><td><b>' + t('x86R_' + r.id) + '</b> <span class="muted">' + Math.floor(r.from) + '–' + (Math.ceil(r.to) - 1) + '</span><div class="muted small" style="white-space:normal">' + t('x86RD_' + r.id, { fee: M(r.fee), r: Math.round(r.royalty * 100), s: Math.round(r.share * 100), legal: M(r.legalM || 0) }) + '</div></td><td>' + st + '</td></tr>';
      }).join('') + '</tbody></table>';
      lic += '<p class="muted small">' + (yf >= CT.X86_CLOSED ? t('x86DoorClosed') : t('x86DoorNote')) + '</p>';
      lines += card(t('x86Title'), '<p class="small">' + t('x86Text', { m: '×' + xm.toFixed(2), who: who.join(', ') || '—' }) + '</p>' + lic);
    }
    if (S.histRivals) {
      var rowsH = [];
      S.rivals.filter(CT.rivalActive).forEach(function (r) { r.products.forEach(function (q) { if (q.hist !== undefined && CT.HIST_CHIPS[q.hist]) rowsH.push({ r: r, q: q, c: CT.HIST_CHIPS[q.hist] }); }); });
      rowsH.sort(function (a, b) { return b.q.perf - a.q.perf; });
      lines += card(t('lineups'), '<p class="muted small">' + t('lineupsNote') + '</p><div class="tablewrap"><table class="small"><thead><tr><th>' + t('product') + '</th><th>' + t('vendor') + '</th><th>' + t('yearCol') + '</th><th>' + t('nodeCol') + '</th><th>' + t('transCol') + '</th><th>' + t('dieCol') + '</th><th>' + t('clockCol') + '</th><th>' + t('coresCol') + '</th><th>' + t('cacheCol') + '</th><th>TDP</th><th>' + t('priceCol') + '</th><th>' + t('performance') + '</th></tr></thead><tbody>' +
        (rowsH.length ? rowsH.map(function (x) {
          var sp = CT.histSpec(x.c);
          return '<tr><td title="' + esc(x.c.ref) + '"><b>' + esc(x.q.name) + '</b>' + (sp.est ? ' <span class="muted" title="' + esc(t('estimated')) + '">*</span>' : '') + '</td><td><i class="dot" style="background:' + x.r.color + '"></i>' + esc(x.r.name) + '</td><td>' + sp.year + '</td><td>' + sp.node + '</td><td>' + sp.trans + '</td><td>' + sp.die + '</td><td>' + sp.clock + '</td><td>' + sp.cores + '</td><td>' + sp.cache + '</td><td>' + sp.tdp + '</td><td>' + M(x.q.launchPrice || x.q.price) + ' → ' + M(x.q.price) + '</td><td>' + P(x.q.perf) + '</td></tr>';
        }).join('') : '<tr><td colspan="12" class="muted">' + t('none') + '</td></tr>') + '</tbody></table></div>');
    }
    var segBtns = ['all'].concat(CT.SEGMENTS.map(function (s) { return s.id; })).map(function (k) { return '<button class="btn ' + (UI.marketSeg === k ? 'primary' : '') + '" data-act="marketSeg" data-id="' + k + '">' + (k === 'all' ? t('allSegments') : CT.segName(k)) + '</button>'; }).join('');
    return '<div class="grid2">' + segs + '</div>' + card(t('competitors'), comp) + lines + card(t('shareHistory'), '<div class="row">' + segBtns + '</div><canvas id="mk-share" class="chart"></canvas>');
  };
  UI.after_market = function (S) {
    var ids = chartIds(S, S.shareHist);
    var series = ids.map(function (id) {
      return { label: id === 'you' ? t('you') : CT.rivalName(S, id), color: colorOf(S, id), data: S.shareHist.map(function (h) {
        var v;
        if (UI.marketSeg === 'all') { v = 0; CT.SEGMENTS.forEach(function (s) { v += ((h.seg[s.id] || {})[id] || 0) * s.share; }); }
        else v = (h.seg[UI.marketSeg] || {})[id] || 0;
        return [CT.yearFrac(h.day), v * 100];
      }) };
    });
    CT.Charts.line(document.getElementById('mk-share'), series, { fmtY: function (v) { return v.toFixed(0) + '%'; }, fmtX: function (x) { return Math.floor(x); }, yMin: 0, empty: t('noData') });
  };

  // ------------------------------------------------------------ marketing
  UI.tab_marketing = function (S) {
    var c = S.campaign, y = CT.year(S);
    var act = c ? '<div class="mini-proj"><b>' + CT.mktName(c.id) + '</b>' + bar(1 - c.left / c.days, 'orange') + '<span>' + c.left + ' ' + t('days') + '</span></div>' : '<p class="muted">' + t('none') + '</p>';
    var rows = CT.MARKETING.map(function (m) {
      var cost = CT.campaignCost(S, m), locked = y < m.year;
      var can = !locked && !c && S.company.cash >= cost;
      return '<div class="techrow ' + (can ? 'can' : '') + '"><div><b>' + CT.mktName(m.id) + '</b> ' + (locked ? '<span class="chip year">' + t('fromYear', { y: m.year }) + '</span>' : '') +
        ' <span class="muted small">' + t('duration') + ' ' + m.days + ' ' + t('days') + ' · ' + t('demandBoost') + ' +' + Math.round(m.boost * 100) + '% · ' + t('brandGain') + ' +' + m.brand + '</span></div>' +
        '<button class="btn ' + (can ? 'primary' : '') + '" data-act="campaign" data-id="' + m.id + '"' + (can ? '' : ' disabled') + '>' + t('launch') + ' ' + M(cost) + '</button></div>';
    }).join('');
    return card(t('brandLevel'), '<div class="brandrow"><b>' + S.company.brand.toFixed(1) + '/100</b>' + bar(S.company.brand / 100) + '</div>') +
      card(t('activeCampaign'), act) + card(t('campaigns'), '<p class="muted small">' + t('oneAtATime') + '</p>' + rows);
  };

  // ------------------------------------------------------------ factory
  UI.tab_factory = function (S) {
    var lc = CT.lineCost(S);
    var k = '<div class="kpis">' + kpi(t('prodLines'), S.fab.lines) + kpi(t('monthlyCap'), N(CT.capacity(S)) + ' ' + t('wafersMo')) + kpi(t('waferSize'), CT.waferSize(S) + ' mm') +
      kpi(t('dailyOpex'), M(S.fab.lines * CT.lineOpex(S))) + kpi(t('utilization'), CT.fmtPct((S.fab.used || 0) / S.fab.lines)) + kpi(t('inventoryValue'), M(S.inventoryValue || 0)) + '</div>';
    var ex = '<h3>' + t('expand') + '</h3><div class="row"><label>' + t('newLines') + '</label><input type="number" min="1" value="2" id="fab-add" class="w70" data-input="fabAdd"> <span class="muted" id="fab-add-cost">' + t('costLbl') + ': ' + M(lc * 2) + '</span> ' + btn(t('expand'), 'expand', '', 'primary') + '</div>';
    var sl = '<h3>' + t('sellLines') + '</h3><div class="row"><label>' + t('sellLines') + '</label><input type="number" min="1" value="1" id="fab-sell" class="w70" data-input="fabSell"> <span class="muted" id="fab-sell-rec">' + t('recoup') + ': ' + M(lc * 0.35) + '</span> ' + btn(t('sell'), 'sellLines') + '</div>';
    var alloc = '<table><thead><tr><th>' + t('product') + '</th><th>' + t('lines') + '</th><th>' + t('stock') + '</th><th>' + t('salesDay') + '</th><th>' + t('yield') + '</th><th>' + t('dpw') + '</th></tr></thead><tbody>' +
      S.products.filter(function (p) { return p.status === 'sale'; }).map(function (p) {
        return '<tr><td>' + esc(p.name) + '</td><td>' + (p.lines ? p.lines : t('auto') + ' (' + (p.prodLines || 0).toFixed(1) + ')') + '</td><td>' + N(p.stock) + '</td><td>' + N(p.avgSales) + '</td><td>' + CT.fmtPct(p.yield) + '</td><td>' + N(p.dpw) + '</td></tr>';
      }).join('') + '</tbody></table>';
    return card(t('waferFab'), k + '<p class="muted small">' + t('waferNote') + '</p>' + ex + sl) + card(t('allocation'), alloc);
  };

  // ------------------------------------------------------------ finance
  UI.tab_finance = function (S) {
    var c = S.company, last = S.months[S.months.length - 1] || { income: 0, expense: 0, net: 0 };
    var rate = CT.interestRate(S);
    var rng = ['year', 'five', 'all'].map(function (k) { return '<button class="btn ' + (UI.chartRange === k ? 'primary' : '') + '" data-act="range" data-id="' + k + '">' + t({ year: 'lastYear', five: 'last5', all: 'all' }[k]) + '</button>'; }).join('');
    var k = '<div class="kpis">' + kpi(t('cash'), M(c.cash), c.cash < 0 ? 'neg' : '') + kpi(t('debt'), M(c.debt)) + kpi(t('loanLimit'), M(Math.max(0, CT.loanLimit(S) - c.debt))) +
      kpi(t('monthIncome'), M(last.income)) + kpi(t('monthExpense'), M(last.expense)) + kpi(t('monthlyNet'), M(last.net), last.net < 0 ? 'neg' : 'pos') + '</div>';
    var loan = '<div class="row"><label>' + t('amount') + '</label><input type="number" min="0" step="100000" value="1000000" id="loan-amt" class="w140"> ' + btn(t('takeLoan'), 'loan', '', 'primary') + btn(t('repay'), 'repay') +
      '<span class="muted small">' + t('dailyInterest', { r: (rate * 100).toFixed(3), y: ((Math.pow(1 + rate, 365) - 1) * 100).toFixed(1) }) + '</span></div>';
    var cats = Object.keys((S.month && S.month.expense) || {});
    var ms = S.months.slice(-12).reverse();
    var pnl = '<div class="tablewrap"><table class="pnl"><thead><tr><th>' + t('month') + '</th><th>' + t('income') + '</th>' + cats.map(function (k2) { return '<th>' + t('x_' + k2) + '</th>'; }).join('') + '<th>' + t('net') + '</th></tr></thead><tbody>' +
      ms.map(function (m) {
        var d = m.detail;
        return '<tr><td>' + m.y + '/' + m.m + '</td><td class="pos">' + M(m.income) + '</td>' + cats.map(function (k2) { return '<td>' + (d && d.expense[k2] ? M(d.expense[k2]) : '—') + '</td>'; }).join('') + '<td class="' + (m.net < 0 ? 'neg' : 'pos') + '">' + M(m.net) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var cum = '<div class="kpis">' + kpi(t('cpusDeveloped'), S.stats.cpusDeveloped) + kpi(t('cpusSold'), N(S.stats.cpusSold)) + kpi(t('totalRevenue'), M(S.stats.totalRevenue)) +
      kpi(t('peakCash'), M(S.stats.peakCash)) + kpi(t('valuation'), M(CT.valuation(S))) + kpi(t('score'), N(CT.score(S))) + '</div>';
    var charts = '<div class="charts">' + ['cash', 'val', 'rev', 'score', 'valShare', 'valShareHist'].map(function (k2) { return '<div class="chartbox"><h4>' + t('ch_' + k2) + '</h4><canvas id="fc-' + k2 + '" class="chart"></canvas></div>'; }).join('') + '</div>';
    return card(t('finOverview'), '<div class="row">' + t('range') + ': ' + rng + '</div>' + k) + card(t('bankLoan'), loan) + card(t('pnl'), pnl) + card(t('cumStats'), cum) + card(t('charts'), charts);
  };
  UI.after_finance = function (S) {
    var from = UI.chartRange === 'year' ? S.day - 365 : UI.chartRange === 'five' ? S.day - 365 * 5 : -1;
    var H = S.history.filter(function (h) { return h.day >= from; });
    var fx = function (x) { return Math.floor(x); };
    function one(id, key, color, fill) {
      CT.Charts.line(document.getElementById('fc-' + id), [{ label: '', color: color, fill: fill, data: H.map(function (h) { return [CT.yearFrac(h.day), h[key]]; }) }], { fmtY: key === 'score' ? N : M, fmtX: fx, empty: t('noData') });
    }
    one('cash', 'cash', '#3ddc84', true); one('val', 'val', '#4ea1ff', true); one('rev', 'rev', '#f5b942', true); one('score', 'score', '#c084fc', true);
    var ids = chartIds(S, H);
    var lastH = S.history[S.history.length - 1];
    CT.Charts.donut(document.getElementById('fc-valShare'), ['you'].concat(S.rivals.filter(CT.rivalActive).map(function (r) { return r.id; })).map(function (id) { return { label: id === 'you' ? t('you') : CT.rivalName(S, id), color: colorOf(S, id), value: lastH ? (lastH.share[id] || 0) : 0 }; }), { empty: t('noData') });
    CT.Charts.line(document.getElementById('fc-valShareHist'), ids.map(function (id) {
      return { label: id === 'you' ? t('you') : CT.rivalName(S, id).split(' ')[0], color: colorOf(S, id), data: H.map(function (h) { return [CT.yearFrac(h.day), (h.share[id] || 0) * 100]; }) };
    }), { fmtY: function (v) { return v.toFixed(0) + '%'; }, fmtX: fx, yMin: 0, empty: t('noData') });
  };

  // ------------------------------------------------------------ news
  var NEWS_CAT = { company: ['info', 'good', 'warn', 'bad', 'tip'], rivals: ['rival', 'chronicle'], chronicle: ['chronicle'], world: ['world', 'flavour'], reports: ['report'] };
  UI.tab_news = function (S) {
    var f = UI.newsFilter;
    var btns = ['all', 'company', 'rivals'].concat(S.histRivals ? ['chronicle'] : []).concat(['world', 'reports']).map(function (k) { return '<button class="btn ' + (f === k ? 'primary' : '') + '" data-act="newsFilter" data-id="' + k + '">' + t('n_' + k) + '</button>'; }).join('');
    var list = S.news.filter(function (n) { return f === 'all' || NEWS_CAT[f].indexOf(n.t) >= 0; }).slice(0, 250);
    return card(t('tab_news'), '<div class="row">' + btns + '</div><ul class="newslist big">' + list.map(newsLine.bind(null, S)).join('') + '</ul>');
  };
})(typeof window !== 'undefined' ? window : globalThis);
