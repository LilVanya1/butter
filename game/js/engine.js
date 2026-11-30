/* Chip Tycoon — simulation engine: game state, daily tick, player actions.
 * No DOM access: runs in the browser and in Node (see tests/). */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};

  // total CPU demand addressable by the five companies (units/day, all segments) by year.
  // Game assumption, sized so the 2020s ≈ 350–400M CPUs/year (order of the PC + server + embedded-CPU market)
  // and the volume-weighted price lands near real CPU ASPs (~$150–300 in 2026 $).
  CT.DEMAND = [[1971, 1200], [1975, 4000], [1980, 13000], [1985, 30000], [1990, 60000], [1995, 130000], [2000, 260000], [2005, 450000], [2010, 700000], [2015, 850000], [2020, 1000000], [2025, 1100000], [2030, 1200000]];
  var MAX_NEWS = 400;
  CT.TAX_RATE = 0.22;

  function news(S, k, p, kind) {
    S.news.unshift({ day: S.day, k: k, p: p || {}, t: kind || 'info' });
    if (S.news.length > MAX_NEWS) S.news.length = MAX_NEWS;
    S._events.push({ type: 'news', k: k, p: p || {}, t: kind || 'info' });
  }
  CT.news = news;

  CT.yf = function (S) { return CT.yearFrac(S.day); };
  CT.year = function (S) { return CT.dateOf(S.day).y; };
  CT.diff = function (S) { return CT.DIFFICULTY[S.difficulty] || CT.DIFFICULTY.normal; };

  // ------------------------------------------------------------------ new game
  CT.newGame = function (opt) {
    opt = opt || {};
    var d = CT.DIFFICULTY[opt.difficulty] || CT.DIFFICULTY.normal;
    var S = {
      version: CT.VERSION, rng: (opt.seed >>> 0) || ((Math.random() * 4294967296) >>> 0), day: 0,
      difficulty: opt.difficulty || 'normal',
      company: {
        name: opt.name || 'Silicon Star', founder: opt.founder || 'Founder',
        logo: opt.logo || { shape: 'hexagon', h: 200, s: 70, l: 55 },
        cash: d.cash, debt: 0, brand: d.brand, rdBudget: 0
      },
      researched: { node: { '10um': true }, trans: { PMOS: true }, pkg: { DIP: true }, arch: {} },
      researching: [],
      fab: { lines: d.lines },
      projects: [], products: [], rivals: [],
      campaign: null,
      month: newMonth(), months: [], history: [], shareHist: [],
      stats: { cpusDeveloped: 0, cpusSold: 0, totalRevenue: 0, peakCash: d.cash, researchSpent: 0 },
      segStats: {}, // per segment rolling units by company (current month)
      events: [], negDays: 0, gameOver: null, endless: false,
      news: [], nextId: 1, nextFlavour: 40, lastShares: {}
    };
    S._events = [];
    S.histRivals = opt.histRivals !== false && !!CT.HIST_COMPANIES;
    if (S.histRivals) CT.x86Init(S);
    if (S.histRivals) CT.HIST_COMPANIES.forEach(function (c) { S.rivals.push(CT.initRival(S, Object.assign({ hist: true, lag: 0.3, prefix: '' }, c))); });
    else CT.RIVALS.forEach(function (r) { S.rivals.push(CT.initRival(S, r)); });
    news(S, 'founded', { name: S.company.name, founder: S.company.founder }, 'good');
    news(S, 'tip_start', {}, 'tip');
    CT.snapshot(S);
    return S;
  };

  function newMonth() {
    return { income: { sales: 0 }, expense: { design: 0, research: 0, lab: 0, wafers: 0, fab: 0, overhead: 0, marketing: 0, interest: 0, holding: 0, recalls: 0, expansion: 0, tax: 0 } };
  }
  function spend(S, cat, amount) { S.company.cash -= amount; S.month.expense[cat] = (S.month.expense[cat] || 0) + amount; }
  CT.spend = spend;

  // ------------------------------------------------------------------ derived values
  CT.waferSize = function (S) {
    var w = 50;
    CT.NODES.forEach(function (n) { if (S.researched.node[n.id] && n.wafer > w) w = n.wafer; });
    return w;
  };
  CT.bestNode = function (S) { var b = CT.NODES[0]; CT.NODES.forEach(function (n) { if (S.researched.node[n.id]) b = n; }); return b; };
  // fab capex per wafer-start-per-month of capacity, 2026 $ (Rock's law: fab cost doubles every ~4 years while
  // fab capacity grows; ≈$150–200k/wspm for 200/300 mm fabs of the 2000s, ≈$250k+ for 5/3 nm; early fabs cheap).
  CT.CAPEX_WSPM = [[1971, 15000], [1980, 40000], [1990, 100000], [2000, 160000], [2010, 190000], [2020, 260000], [2030, 450000]];
  // buying a line (60 wafer starts / month) equipped for a node
  CT.lineCostNode = function (node) { return CT.WAFERS_PER_LINE_MONTH * CT.logInterp(CT.CAPEX_WSPM, node.year); };
  CT.lineCost = function (S) { return CT.lineCostNode(CT.bestNode(S)); };
  // fixed upkeep of a line per day: staff/utilities (≈10% of the foundry value of its output) +
  // tool refresh / depreciation (current line price over 7 years) — lines keep up with your best node.
  CT.lineOpexNode = function (node, yf) { return CT.WAFERS_PER_LINE_MONTH * 0.1 * CT.waferPrice(node, yf) / 30 + CT.lineCostNode(node) / (7 * 365); };
  CT.lineOpex = function (S) { return CT.lineOpexNode(CT.bestNode(S), CT.yf(S)); };
  CT.OVERHEAD_BASE = 2.0e6; CT.OVERHEAD_SHARE = 0.05;
  CT.overheadDay = function (S) { return (CT.OVERHEAD_BASE + CT.OVERHEAD_SHARE * CT.revenue12(S)) / 365; };
  CT.capacity = function (S) { return S.fab.lines * CT.WAFERS_PER_LINE_MONTH; };
  CT.archList = function (S) { return CT.ARCH.filter(function (a) { return S.researched.arch[a.id]; }).map(function (a) { return a.id; }); };
  CT.labRef = function (S) { return 500000; };
  CT.labMult = function (S) { return 1 + Math.min(2, Math.sqrt(S.company.rdBudget / CT.labRef(S))); };
  CT.interestRate = function (S) { return CT.diff(S).rate; };
  CT.revenue12 = function (S) {
    var r = 0, n = S.months.length;
    for (var i = Math.max(0, n - 12); i < n; i++) r += S.months[i].income;
    return r;
  };
  CT.valuation = function (S) {
    var c = S.company;
    var ip = 0;
    CT.NODES.forEach(function (n) { if (S.researched.node[n.id]) ip += n.cost * 0.25; });
    var fabV = S.fab.lines * CT.lineCost(S) * 0.4;
    var prof = 0, n = S.months.length;
    for (var i = Math.max(0, n - 12); i < n; i++) prof += S.months[i].net;
    return Math.max(0, c.cash - c.debt + CT.revenue12(S) * 1.6 + Math.max(0, prof) * 4 + fabV + ip + c.brand * 170000);
  };
  CT.loanLimit = function (S) {
    return CT.diff(S).loanBase + CT.valuation(S) * 0.4;
  };
  CT.score = function (S) {
    var techs = Object.keys(S.researched.node).length + Object.keys(S.researched.trans).length + Object.keys(S.researched.pkg).length + Object.keys(S.researched.arch).length;
    return Math.round(CT.valuation(S) / 1e5 + S.stats.cpusSold / 1000 + S.stats.cpusDeveloped * 50 + techs * 100 + S.company.brand * 20);
  };
  // ---- player entry into x86 (three historical windows, see CT.X86_ROUTES)
  CT.canLicenseX86 = function (S) { return !!CT.x86OpenRoute(S, CT.yf(S)); };
  CT.licenseX86 = function (S) {
    var r = CT.x86OpenRoute(S, CT.yf(S));
    if (!r) return { ok: false, reason: 'x86' };
    if (S.company.cash < r.fee) return { ok: false, reason: 'cash' };
    spend(S, r.id === 'clone' ? 'legal' : 'royalty', r.fee);
    var x = S.x86;
    x.licensed = true; x.route = r.id; x.since = S.day; x.share = r.share; x.royalty = r.royalty;
    if (r.id === 'clone') x.suit = { start: S.day, verdict: S.day + Math.round(720 + CT.rand(S) * 720), next: S.day + 120 };
    news(S, 'x86_got_' + r.id, { fee: CT.fmtMoney(r.fee), r: Math.round(r.royalty * 100), legal: CT.fmtMoney(r.legalM || 0) }, 'good');
    return { ok: true, route: r.id };
  };
  CT.x86Monthly = function (S, yf) {
    var x = S.x86; x.told = x.told || []; x.failed = x.failed || [];
    function tell(k, p, t) { if (x.told.indexOf(k) < 0) { x.told.push(k); news(S, k, p || {}, t || 'chronicle'); } }
    // window announcements
    CT.X86_ROUTES.forEach(function (r) {
      if (yf >= r.from && yf < r.to && (!r.needs || x.fired.indexOf(r.needs) >= 0) && !x.licensed)
        tell('x86_open_' + r.id, { fee: CT.fmtMoney(r.fee), r: Math.round(r.royalty * 100) }, 'tip');
      if (yf >= r.to && x.told.indexOf('x86_open_' + r.id) >= 0 && !x.licensed) tell('x86_close_' + r.id);
    });
    if (yf >= CT.X86_CLOSED) tell('x86_closed');
    // clean-room clone: lawsuits until the verdict
    var s = x.suit;
    if (x.licensed && x.route === 'clone' && s && !s.done) {
      spend(S, 'legal', CT.x86Route('clone').legalM);
      if (S.day >= s.next && S.day < s.verdict) { s.next = S.day + Math.round(150 + CT.rand(S) * 150); s.n = (s.n || 0) + 1; news(S, 'x86_suit', { n: s.n + 1 }, 'warn'); }
      if (S.day >= s.verdict) {
        s.done = true;
        var roll = CT.rand(S);
        if (roll < 0.5) { x.share = 0.55; news(S, 'x86_suit_win', {}, 'good'); }
        else if (roll < 0.82) { var lump = 40e6; spend(S, 'legal', lump); x.royalty = 0.03; news(S, 'x86_suit_settle', { fee: CT.fmtMoney(lump), r: 3 }, 'warn'); }
        else { x.licensed = false; x.route = null; x.share = 0; x.failed.push('clone'); news(S, 'x86_suit_lose', {}, 'bad'); }
      }
    }
  };
  CT.monthlyNet = function (S) { var m = S.months[S.months.length - 1]; return m ? m.net : 0; };

  // ------------------------------------------------------------------ research
  var CATS = { node: CT.NODES, trans: CT.TRANSISTORS, pkg: CT.PACKAGES, arch: CT.ARCH };
  CT.researchInfo = function (S, cat, id) {
    var list = CATS[cat], idx = -1, item;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { idx = i; item = list[i]; }
    var cost = cat === 'node' ? item.cost : cat === 'pkg' ? item.cost0 : item.cost;
    var days = item.days;
    var done = !!S.researched[cat][id];
    var active = S.researching.some(function (r) { return r.cat === cat && r.id === id; });
    var reason = null;
    if (!done && !active) {
      if (CT.year(S) < item.year) reason = 'year';
      else if (cat === 'arch' ? (item.req && !S.researched.arch[item.req]) : (idx > 0 && !S.researched[cat][list[idx - 1].id])) reason = 'prereq';
      else if (cat === 'trans' && !S.researched.node[CT.NODES[item.minNode].id]) reason = 'node';
      else if (S.researching.length >= 3) reason = 'slots';
      else if (S.company.cash < cost) reason = 'cash';
    }
    return { item: item, cost: cost, days: days, done: done, active: active, reason: reason, can: !done && !active && !reason };
  };
  CT.startResearch = function (S, cat, id) {
    var inf = CT.researchInfo(S, cat, id);
    if (!inf.can) return { ok: false, reason: inf.reason || 'done' };
    spend(S, 'research', inf.cost);
    S.stats.researchSpent += inf.cost;
    S.researching.push({ cat: cat, id: id, progress: 0, days: inf.days });
    news(S, 'research_start', { cat: cat, id: id, cost: CT.fmtMoney(inf.cost) });
    return { ok: true };
  };
  CT.setRdBudget = function (S, v) { S.company.rdBudget = Math.max(0, Math.round(+v || 0)); };

  // ------------------------------------------------------------------ CPU design projects
  CT.startDesign = function (S, spec) {
    var yf = CT.yf(S);
    if (!S.researched.node[spec.node] || !S.researched.trans[spec.trans] || !S.researched.pkg[spec.pkg]) return { ok: false, reason: 'tech' };
    spec.arch = CT.archList(S);
    if (!S.researched.arch.smt) spec.smt = false;
    var e = CT.evalDesign(spec, yf, CT.waferSize(S));
    if (e.errors.length) return { ok: false, reason: e.errors[0] };
    if (S.projects.length >= 3) return { ok: false, reason: 'projSlots' };
    if (S.company.cash < e.rdCost * 0.1) return { ok: false, reason: 'cash' };
    var name = (spec.name || '').trim() || ('CPU-' + (S.stats.cpusDeveloped + S.projects.length + 1));
    var p = { id: S.nextId++, name: name, brand: (spec.brand || '').trim(), spec: JSON.parse(JSON.stringify(spec)), est: e,
      progress: 0, days: e.rdDays, invest: 1, spent: 0, baseDaily: e.rdCost / e.rdDays, started: S.day };
    S.projects.push(p);
    news(S, 'design_start', { name: name, days: e.rdDays, cost: CT.fmtMoney(e.rdCost) });
    return { ok: true, project: p };
  };
  CT.setInvest = function (S, pid, v) { S.projects.forEach(function (p) { if (p.id === pid) p.invest = CT.clamp(+v, 0.25, 3); }); };
  CT.cancelProject = function (S, pid) {
    var p = S.projects.filter(function (x) { return x.id === pid; })[0];
    if (!p) return;
    S.projects = S.projects.filter(function (x) { return x.id !== pid; });
    news(S, 'design_cancel', { name: p.name, spent: CT.fmtMoney(p.spent) }, 'warn');
  };

  function releaseProduct(S, p) {
    var yf = CT.yf(S);
    var e = CT.evalDesign(p.spec, yf, CT.waferSize(S));
    var prod = {
      id: p.id, name: p.name, brand: p.brand, spec: p.spec, perf: e.perf, power: e.power, temp: e.temp, ipc: e.ipc,
      transistors: e.transistors, yield: e.yield, unitCost: e.unitCost, dpw: e.dpw, waferCost: e.waferCost, atp: e.atp,
      price: 0, lines: 0, status: 'sale', stock: 0, launch: S.day,
      sold: 0, revenue: 0, profit: 0, pop: 1, rep: 1, avgSales: 0, noSaleDays: 0, seg: {}, peakShare: 0,
      heatLevel: 0, incidents: 0, rdCost: p.spent, monthSold: 0, invWarn: false
    };
    prod.price = Math.round(CT.bestPrice(S, prod, e.suggestedPrice) * 100) / 100;
    // initial demand guess so auto-production builds a launch stock
    prod.avgSales = Math.max(1, CT.estimateDemand(S, prod) * 0.8);
    S.products.push(prod);
    S.stats.cpusDeveloped++;
    news(S, 'launch', { name: prod.name, perf: CT.fmtPerf(prod.perf), price: CT.fmtMoney(prod.price) }, 'good');
    S._events.push({ type: 'toast', k: 'toast_launch', p: { name: prod.name } });
  }

  // ------------------------------------------------------------------ products
  function prodById(S, id) { return S.products.filter(function (x) { return x.id === id; })[0]; }
  CT.prodById = prodById;
  CT.setPrice = function (S, id, price) { var p = prodById(S, id); if (p && price > 0) p.price = Math.round(price * 100) / 100; };
  CT.setLines = function (S, id, n) { var p = prodById(S, id); if (p) p.lines = Math.max(0, Math.min(S.fab.lines, n | 0)); };
  CT.discontinue = function (S, id) { var p = prodById(S, id); if (p && p.status === 'sale') { p.status = 'disc'; news(S, 'discontinued', { name: p.name }); } };
  CT.resume = function (S, id) { var p = prodById(S, id); if (p && p.status === 'disc') { p.status = 'sale'; p.noSaleDays = 0; news(S, 'resumed', { name: p.name }); } };
  CT.deleteProduct = function (S, id) { var p = prodById(S, id); if (p && p.status !== 'sale') S.products = S.products.filter(function (x) { return x.id !== id; }); };

  CT.badges = function (S, p) {
    var b = [];
    if (p.status === 'recalled') b.push('recalled');
    else if (p.status === 'disc') b.push('disc');
    else if (p.stock < 1 && p.avgSales > 0.5) b.push('oos');
    else b.push('sale');
    var age = (S.day - p.launch) / 365;
    if (p.sold >= 10e6 || p.peakShare >= 0.35) b.push('legendary');
    else if (p.sold >= 1e6 || (age >= 8 && p.sold >= 100000)) b.push('classic');
    if (p.status === 'sale' && p.heatLevel > 0) b.push('hot' + p.heatLevel);
    return b;
  };

  // ------------------------------------------------------------------ marketing
  // campaigns help less the better known you already are
  CT.brandGain = function (b, g) { return Math.min(100, b + g * Math.pow(1 - b / 100, 1.5)); };
  CT.campaignCost = function (S, m) { return m.cost; };
  CT.startCampaign = function (S, id) {
    if (S.campaign) return { ok: false, reason: 'busy' };
    var m = CT.MARKETING.filter(function (x) { return x.id === id; })[0];
    if (!m || CT.year(S) < m.year) return { ok: false, reason: 'year' };
    var c = CT.campaignCost(S, m);
    if (S.company.cash < c) return { ok: false, reason: 'cash' };
    spend(S, 'marketing', c);
    S.campaign = { id: id, left: m.days, days: m.days, boost: m.boost };
    S.company.brand = CT.brandGain(S.company.brand, m.brand / 2);
    news(S, 'campaign_start', { id: id, cost: CT.fmtMoney(c) });
    return { ok: true };
  };

  // ------------------------------------------------------------------ factory
  CT.expandFab = function (S, n) {
    n = n | 0; if (n <= 0) return { ok: false };
    var c = CT.lineCost(S) * n;
    if (S.company.cash < c) return { ok: false, reason: 'cash' };
    spend(S, 'expansion', c);
    S.fab.lines += n;
    news(S, 'fab_expand', { n: n, cost: CT.fmtMoney(c) });
    return { ok: true };
  };
  CT.sellFab = function (S, n) {
    n = Math.min(n | 0, S.fab.lines - 1); if (n <= 0) return { ok: false };
    var r = CT.lineCost(S) * n * 0.35;
    S.fab.lines -= n; S.company.cash += r;
    S.products.forEach(function (p) { if (p.lines > S.fab.lines) p.lines = S.fab.lines; });
    news(S, 'fab_sell', { n: n, cash: CT.fmtMoney(r) });
    return { ok: true };
  };

  // ------------------------------------------------------------------ finance
  CT.takeLoan = function (S, a) {
    a = Math.floor(+a || 0);
    var room = CT.loanLimit(S) - S.company.debt;
    if (a <= 0) return { ok: false };
    if (a > room) return { ok: false, reason: 'limit' };
    S.company.debt += a; S.company.cash += a;
    news(S, 'loan', { a: CT.fmtMoney(a) });
    return { ok: true };
  };
  CT.repayLoan = function (S, a) {
    a = Math.min(Math.floor(+a || 0), S.company.debt, Math.max(0, S.company.cash));
    if (a <= 0) return { ok: false };
    S.company.debt -= a; S.company.cash -= a;
    news(S, 'repay', { a: CT.fmtMoney(a) });
    return { ok: true };
  };

  // ------------------------------------------------------------------ market model
  CT.segDemand = function (S, seg, yf) {
    var m = 1;
    S.events.forEach(function (e) { if (e.mult.all) m *= e.mult.all; if (e.mult[seg.id]) m *= e.mult[seg.id]; });
    return CT.logInterp(CT.DEMAND, yf) * seg.share * CT.diff(S).demand * m;
  };
  // attractiveness of a CPU in a segment. o = {perf, price, power, temp, brand, age(days), pop, rep, boost}
  CT.attract = function (seg, o, yf) {
    var target = CT.frontier(yf) * seg.perfRel;
    var pr = o.perf / target;
    var perfS = pr <= 1 ? Math.pow(pr, seg.perfExp * 1.3) : 1 + (1 - 1 / pr) * seg.perfExp;
    var anchor = CT.segAnchor(seg, yf);
    var priceS = Math.min(6, Math.pow(anchor / Math.max(o.price, 0.01), seg.elast));
    var powS = 1 / (1 + Math.pow(o.power / seg.powHalf, 2));
    var heatS = o.temp > 85 ? Math.exp(-(o.temp - 85) / 25) : 1;
    var brandS = 0.6 + o.brand / 100 * 0.8;
    var nov = 1 + 0.25 * Math.exp(-o.age / 200);
    var x86 = o.x86 > 1 ? (seg.id === 'emb' ? 1 + (o.x86 - 1) * 0.3 : o.x86) : 1;
    var emb = 1;
    // embedded design wins: an MCU is judged on fit for the socket, not on MIPS against the PC frontier
    if (seg.id === 'emb' && o.emb > 1) { emb = o.emb; perfS = Math.max(perfS, 0.35); }
    return perfS * priceS * powS * heatS * brandS * nov * x86 * emb * (o.pop || 1) * (o.rep || 1) * (1 + (o.boost || 0));
  };
  var SHARP = 2.2, OUTSIDE = 0.6;

  function offers(S, yf) {
    var list = [];
    var boost = S.campaign ? S.campaign.boost : 0;
    var myX86 = CT.x86Mult(S, CT.x86Share(S, 'you'), yf);
    S.products.forEach(function (p) {
      if (p.status === 'recalled') return;
      if (p.status === 'disc' && p.stock < 1) return;
      list.push({ owner: 'you', p: p, perf: p.perf, price: p.price, power: p.power, temp: p.temp, brand: S.company.brand,
        age: S.day - p.launch, pop: p.pop, rep: p.rep, boost: boost, x86: myX86 });
    });
    S.rivals.forEach(function (r) {
      if (r.dead) return;
      var eco = CT.rivalEco(r, yf), rx = CT.x86Mult(S, CT.x86Share(S, r.id), yf);
      r.products.forEach(function (q) {
        list.push({ owner: r.id, r: r, q: q, perf: q.perf, price: q.price, power: q.power, temp: q.temp, brand: r.brand,
          age: S.day - q.launch, pop: 1, rep: eco, boost: r.adBoost || 0, x86: q.hist !== undefined && CT.histNonX86(q.hist) ? 1 : rx, emb: CT.rivalEmb(r, q) });
      });
    });
    return list;
  }
  CT.offers = offers;

  // price that maximises expected daily gross profit against today's market (used at launch and by the
  // "optimal price" button). Search is bounded to [1.15 × unit cost, 3 × flagship reference].
  CT.bestPrice = function (S, prod, fallback) {
    var yf = CT.yf(S), lo = Math.max(0.05, prod.unitCost * 1.15), hi = Math.max(lo * 1.01, CT.logInterp(CT.PRICE_REF, yf) * 3);
    var best = fallback || lo, bestV = -1, n = 36;
    for (var i = 0; i <= n; i++) {
      var pr = lo * Math.pow(hi / lo, i / n);
      var tmp = { perf: prod.perf, price: pr, power: prod.power, temp: prod.temp, id: prod.id };
      var v = (pr - prod.unitCost) * CT.estimateDemand(S, tmp, prod);
      if (v > bestV) { bestV = v; best = pr; }
    }
    return best;
  };
  // expected daily units for a (new) player product given today's market
  CT.estimateDemand = function (S, prod, exclude) {
    var yf = CT.yf(S), list = offers(S, yf), total = 0;
    exclude = exclude || prod;
    var me = { perf: prod.perf, price: prod.price, power: prod.power, temp: prod.temp, brand: S.company.brand, age: 0, pop: 1, rep: 1, boost: S.campaign ? S.campaign.boost : 0, x86: CT.x86Mult(S, CT.x86Share(S, 'you'), yf) };
    CT.SEGMENTS.forEach(function (seg) {
      var W = 0;
      list.forEach(function (o) { if (o.p !== exclude) W += Math.pow(CT.attract(seg, o, yf), SHARP); });
      var w = Math.pow(CT.attract(seg, me, yf), SHARP);
      W += w;
      total += CT.segDemand(S, seg, yf) * (W / (W + OUTSIDE)) * (w / W);
    });
    return total;
  };

  function marketDay(S, yf) {
    var list = offers(S, yf);
    var rivalWant = {};
    var segUnits = {};
    CT.SEGMENTS.forEach(function (seg) {
      var D = CT.segDemand(S, seg, yf), W = 0;
      var ws = list.map(function (o) { var w = Math.pow(CT.attract(seg, o, yf), SHARP); W += w; return w; });
      var cap = W / (W + OUTSIDE);
      var su = segUnits[seg.id] = {};
      list.forEach(function (o, i) {
        var want = W > 0 ? D * cap * ws[i] / W : 0;
        o.want = (o.want || 0) + want;
        o.segWant = o.segWant || {};
        o.segWant[seg.id] = want;
        o.share = o.share || {};
        o.share[seg.id] = W > 0 ? ws[i] / W : 0;
      });
      su._total = D;
    });
    // fulfil
    list.forEach(function (o) {
      if (o.owner === 'you') {
        var p = o.p, units = Math.min(p.stock, o.want);
        p.stock -= units;
        var rev = units * p.price;
        p.sold += units; p.revenue += rev; p.profit += units * (p.price - p.unitCost); p.monthSold += units;
        p.avgSales = p.avgSales * 0.97 + o.want * 0.03;
        p.dayUnits = units;
        p.noSaleDays = units > 0.5 ? 0 : p.noSaleDays + 1;
        S.company.cash += rev; S.month.income.sales += rev;
        if (S.x86 && S.x86.licensed && S.x86.royalty && rev > 0) spend(S, 'royalty', rev * S.x86.royalty);
        S.stats.cpusSold += units; S.stats.totalRevenue += rev;
        p.seg = o.share; p.segWant = o.segWant;
        var ratio = o.want > 0 ? units / o.want : 0;
        CT.SEGMENTS.forEach(function (seg) { addSeg(S, seg.id, 'you', (o.segWant[seg.id] || 0) * ratio); });
      } else {
        rivalWant[o.owner] = (rivalWant[o.owner] || 0) + o.want;
      }
    });
    // rivals are capacity-limited
    list.forEach(function (o) {
      if (o.owner === 'you') return;
      var r = o.r, tot = rivalWant[r.id] || 1;
      var ratio = Math.min(1, r.capacity / tot);
      var units = o.want * ratio;
      var rev = units * o.q.price;
      r.cash += rev - units * o.q.unitCost;
      r.monthRev += rev; r.monthUnits += units; r.util = Math.min(1.5, tot / r.capacity);
      o.q.sold += units;
      o.q.seg = o.share;
      CT.SEGMENTS.forEach(function (seg) { addSeg(S, seg.id, r.id, (o.segWant[seg.id] || 0) * ratio); });
    });
  }
  function addSeg(S, seg, who, u) {
    var s = S.segStats[seg] = S.segStats[seg] || {};
    s[who] = (s[who] || 0) + u;
  }

  // ------------------------------------------------------------------ production
  function productionDay(S, yf) {
    var linesFree = S.fab.lines;
    var perLineDay = CT.WAFERS_PER_LINE_MONTH / 30;
    var active = S.products.filter(function (p) { return p.status === 'sale'; });
    active.forEach(function (p) { p.prodLines = 0; });
    // manual allocations first
    active.forEach(function (p) {
      if (p.lines > 0) { var n = Math.min(p.lines, linesFree); p.prodLines = n; linesFree -= n; }
    });
    // automatic: only produce what is needed to keep ~60 days of stock (fixes runaway inventory)
    var autos = active.filter(function (p) { return p.lines === 0; });
    var need = autos.map(function (p) {
      var target = Math.max(p.avgSales * 60, 5);
      var deficit = Math.max(0, target - p.stock);
      return deficit / Math.max(1e-9, p.dpw * p.yield) / perLineDay / 20; // lines needed to close gap in ~20 days
    });
    var totalNeed = need.reduce(function (a, b) { return a + b; }, 0);
    if (totalNeed > 0) {
      var scale = Math.min(1, linesFree / totalNeed);
      autos.forEach(function (p, i) { p.prodLines = need[i] * scale; });
    }
    var used = 0;
    active.forEach(function (p) {
      if (p.prodLines <= 0) return;
      var wafers = p.prodLines * perLineDay;
      used += p.prodLines;
      var good = wafers * p.dpw * p.yield;
      p.stock += good;
      // wafer starts + assembly/packaging/test of every good die
      spend(S, 'wafers', wafers * p.waferCost + good * (p.atp || 0));
      // inventory warning for manual allocation
      p.invWarn = p.lines > 0 && p.stock > Math.max(p.avgSales, 1) * 180;
    });
    S.fab.used = used;
    // fixed fab opex & holding cost
    spend(S, 'fab', S.fab.lines * CT.lineOpex(S));
    // corporate overhead (HQ, sales, admin): a fixed base plus a share of revenue (SG&A-like)
    spend(S, 'overhead', CT.overheadDay(S));
    var inv = 0;
    S.products.forEach(function (p) { inv += p.stock * p.unitCost; });
    S.inventoryValue = inv;
    spend(S, 'holding', inv * 0.0004);
  }

  // ------------------------------------------------------------------ overheating
  function heatMonthly(S) {
    S.products.forEach(function (p) {
      if (p.status !== 'sale' || p.monthSold < 1) { p.heatLevel = 0; return; }
      var lvl = p.temp >= CT.HEAT.l3 ? 3 : p.temp >= CT.HEAT.l2 ? 2 : p.temp >= CT.HEAT.l1 ? 1 : 0;
      p.heatLevel = lvl;
      if (!lvl) return;
      var r = CT.rand(S);
      if (lvl === 1 && r < 0.3) {
        p.rep *= 0.95; p.incidents++; S.company.brand = Math.max(0, S.company.brand - 0.5);
        news(S, 'heat1', { name: p.name, t: Math.round(p.temp) }, 'warn');
      } else if (lvl >= 2 && r < 0.55) {
        p.rep *= 0.85; p.incidents++; S.company.brand = Math.max(0, S.company.brand - 2);
        var refund = p.monthRev * 0.05;
        spend(S, 'recalls', refund);
        news(S, 'heat2', { name: p.name, t: Math.round(p.temp), cost: CT.fmtMoney(refund) }, 'bad');
      }
      if (lvl === 3 && p.incidents >= 2 && CT.rand(S) < 0.4) {
        var cost = Math.min(p.revenue * 0.2, Math.max(0, S.company.cash) * 0.5 + p.revenue * 0.05);
        spend(S, 'recalls', cost);
        p.status = 'recalled'; p.stock = 0; p.lines = 0;
        S.company.brand = Math.max(0, S.company.brand - 10);
        news(S, 'recall', { name: p.name, cost: CT.fmtMoney(cost) }, 'bad');
        S._events.push({ type: 'toast', k: 'toast_recall', p: { name: p.name }, t: 'bad' });
      }
    });
  }

  // ------------------------------------------------------------------ daily tick
  CT.step = function (S, days) {
    S._events = S._events || [];
    for (var i = 0; i < (days || 1); i++) {
      if (S.gameOver && !S.endless) break;
      tick(S);
    }
    var ev = S._events; S._events = [];
    return ev;
  };

  function tick(S) {
    var before = CT.dateOf(S.day);
    S.day++;
    var dt = CT.dateOf(S.day), yf = CT.yearFrac(S.day);
    var c = S.company;

    // world events
    if (S.x86) CT.X86_EVENTS.forEach(function (e) {
      if (dt.y === e.y && dt.m === e.m && dt.d === (e.d || 1) && S.x86.fired.indexOf(e.id) < 0) {
        S.x86.fired.push(e.id);
        if (e.dem) S.events.push({ x: e.id, mult: e.dem, until: S.day + e.days });
        news(S, 'x86_' + e.id, { m: '×' + String(e.lvl).replace('.', CT.lang === 'en' ? '.' : ',') }, 'chronicle');
      }
    });
    if (S.x86 && dt.d === 1) CT.x86Monthly(S, yf);
    CT.WORLD_EVENTS.forEach(function (e, i) {
      if (S.x86 && CT.X86_EVENTS.some(function (x) { return x.replaces === e.y; })) return; // replaced by the x86 chronicle event
      if (dt.y === e.y && dt.m === e.m && dt.d === 1) {
        S.events.push({ i: i, mult: e.mult, until: S.day + e.days });
        news(S, 'world', { i: i }, 'world');
      }
    });
    S.events = S.events.filter(function (e) { return e.until > S.day; });

    // research labs
    var lm = CT.labMult(S);
    spend(S, 'lab', c.rdBudget / 30);
    S.researching.slice().forEach(function (r) {
      r.progress += lm;
      if (r.progress >= r.days) {
        S.researched[r.cat][r.id] = true;
        S.researching.splice(S.researching.indexOf(r), 1);
        news(S, 'research_done', { cat: r.cat, id: r.id }, 'good');
        S._events.push({ type: 'toast', k: 'toast_research', p: { cat: r.cat, id: r.id } });
      }
    });

    // design projects
    var designBonus = 1 + 0.25 * Math.min(1, c.rdBudget / CT.labRef(S));
    S.projects.slice().forEach(function (p) {
      var cost = p.baseDaily * p.invest;
      spend(S, 'design', cost); p.spent += cost;
      p.progress += Math.pow(p.invest, 0.75) * designBonus;
      if (p.progress >= p.days) {
        S.projects.splice(S.projects.indexOf(p), 1);
        releaseProduct(S, p);
      }
    });

    // campaign
    if (S.campaign) {
      S.campaign.left--;
      if (S.campaign.left <= 0) {
        var m = CT.MARKETING.filter(function (x) { return x.id === S.campaign.id; })[0];
        c.brand = CT.brandGain(c.brand, m ? m.brand / 2 : 0);
        news(S, 'campaign_end', { id: S.campaign.id });
        S.campaign = null;
      }
    }

    productionDay(S, yf);
    marketDay(S, yf);
    CT.rivalsDay(S, yf);

    // interest
    if (c.debt > 0) spend(S, 'interest', c.debt * CT.interestRate(S));

    // auto-retire products that stopped selling
    S.products.forEach(function (p) {
      if (p.status === 'sale' && p.noSaleDays > 120 && S.day - p.launch > 180) {
        p.status = 'disc';
        news(S, 'auto_retire', { name: p.name }, 'warn');
      }
    });

    // flavour news
    if (--S.nextFlavour <= 0) {
      S.nextFlavour = 60 + Math.floor(CT.rand(S) * 120);
      news(S, 'flavour', { i: Math.floor(CT.rand(S) * CT.FLAVOUR.ru.length) }, 'flavour');
    }

    if (c.cash > S.stats.peakCash) S.stats.peakCash = c.cash;

    // month rollover
    if (dt.m !== before.m) monthEnd(S, before);
    if (dt.y !== before.y) yearEnd(S, dt.y);

    // bankruptcy
    if (c.cash < 0) {
      S.negDays++;
      if (S.negDays === 1) { news(S, 'cash_negative', {}, 'bad'); S._events.push({ type: 'toast', k: 'toast_negative', t: 'bad' }); }
      if (S.negDays === 30) S._events.push({ type: 'toast', k: 'toast_negative2', t: 'bad' });
      if (S.negDays >= 60 && !S.gameOver) {
        S.gameOver = { reason: 'bankrupt', day: S.day, score: CT.score(S) };
        news(S, 'bankrupt', {}, 'bad');
        S._events.push({ type: 'gameOver' });
      }
    } else S.negDays = 0;
  }

  function monthEnd(S, prev) {
    var mo = S.month, inc = 0, exp = 0;
    Object.keys(mo.income).forEach(function (k) { inc += mo.income[k]; });
    Object.keys(mo.expense).forEach(function (k) { exp += mo.expense[k]; });
    // corporate income tax on monthly profit (losses are carried forward)
    var taxable = inc - exp - (S.taxLoss || 0);
    if (taxable > 0) { var tax = taxable * CT.TAX_RATE; S.company.cash -= tax; mo.expense.tax = tax; exp += tax; S.taxLoss = 0; }
    else S.taxLoss = Math.min(-taxable, 1e15);
    S.months.push({ y: prev.y, m: prev.m, income: inc, expense: exp, net: inc - exp, detail: mo });
    if (S.months.length > 800) S.months.shift();
    if (S.months.length > 24) delete S.months[S.months.length - 25].detail;
    S.month = newMonth();
    var yf = CT.yf(S), w = CT.waferSize(S);
    // products: costs fall as the process matures; popularity follows success
    S.products.forEach(function (p) {
      var yc = CT.yieldAndCost(p.spec, yf, w);
      p.yield = yc.yield; p.dpw = yc.dpw; p.waferCost = yc.waferCost; p.unitCost = yc.unitCost; p.atp = yc.atp;
      var best = 0; Object.keys(p.seg || {}).forEach(function (k) { if (p.seg[k] > best) best = p.seg[k]; });
      if (p.status === 'sale') p.peakShare = Math.max(p.peakShare, best);
      p.pop = CT.clamp(p.pop * 0.9 + (0.7 + best * 2) * 0.1, 0.5, 1.6);
      p.monthRev = p.monthSold * p.price;
    });
    heatMonthly(S);
    S.products.forEach(function (p) { p.monthSold = 0; });
    // brand drifts toward a level justified by market presence
    var sh = CT.overallShare(S, 'you');
    var target = 10 + 80 * Math.sqrt(sh);
    S.company.brand = CT.clamp(S.company.brand + (target - S.company.brand) * 0.05, 0, 100);
    CT.rivalsMonthly(S, yf);
    // market share history
    var rec = { day: S.day, seg: {} };
    CT.SEGMENTS.forEach(function (seg) {
      var s = S.segStats[seg.id] || {}, tot = 0;
      Object.keys(s).forEach(function (k) { tot += s[k]; });
      rec.seg[seg.id] = {};
      Object.keys(s).forEach(function (k) { var v = tot > 0 ? Math.round(s[k] / tot * 1000) / 1000 : 0; if (v > 0 || k === 'you') rec.seg[seg.id][k] = v; }); // zero shares omitted (save size)
    });
    S.lastShares = rec.seg;
    S.shareHist.push(rec);
    if (S.shareHist.length > 800) S.shareHist.shift();
    S.segStats = {};
    CT.snapshot(S);
  }
  CT.overallShare = function (S, who) {
    var tot = 0, me = 0;
    CT.SEGMENTS.forEach(function (seg) {
      var s = S.segStats[seg.id] || {};
      Object.keys(s).forEach(function (k) { tot += s[k]; if (k === who) me += s[k]; });
    });
    return tot > 0 ? me / tot : 0;
  };

  CT.snapshot = function (S) {
    var vals = { you: CT.valuation(S) };
    S.rivals.forEach(function (r) { vals[r.id] = CT.rivalActive(r) ? CT.rivalValuation(S, r) : 0; });
    var tot = 0; Object.keys(vals).forEach(function (k) { tot += vals[k]; });
    var share = {}; Object.keys(vals).forEach(function (k) { var v = tot > 0 ? Math.round(vals[k] / tot * 1e4) / 1e4 : 0; if (v > 0 || k === 'you') share[k] = v; });
    S.history.push({ day: S.day, cash: S.company.cash, val: vals.you, rev: S.stats.totalRevenue, score: CT.score(S), share: share, debt: S.company.debt });
    if (S.history.length > 1000) S.history.shift();
  };

  function yearEnd(S, y) {
    var ranking = [{ id: 'you', v: CT.valuation(S) }];
    S.rivals.forEach(function (r) { if (CT.rivalActive(r)) ranking.push({ id: r.id, v: CT.rivalValuation(S, r) }); });
    ranking.sort(function (a, b) { return b.v - a.v; });
    var pos = 1 + ranking.map(function (x) { return x.id; }).indexOf('you');
    news(S, 'year_report', { y: y - 1, val: CT.fmtMoney(ranking[pos - 1].v), pos: pos, n: ranking.length }, 'report');
    S._events.push({ type: 'newYear', y: y });
    if (y >= CT.END_YEAR && !S.gameOver && !S.endless) {
      S.gameOver = { reason: 'end', day: S.day, score: CT.score(S), pos: pos };
      news(S, 'game_end', {}, 'report');
      S._events.push({ type: 'gameOver' });
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
