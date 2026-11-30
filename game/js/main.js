/* Chip Tycoon — app shell: screens, game loop, input handling, modals, saves, hotkeys. */
(function (G) {
  'use strict';
  var CT = G.CT, UI = CT.UI, t = CT.t;
  var App = CT.App = { S: null, speedIdx: 1, paused: false, settings: CT.loadSettings(), acc: 0, lastRender: 0, newLogo: { shape: 'hexagon', h: 205, s: 75, l: 55 }, newDiff: 'normal' };
  var SPEEDS = [1, 3, 10, 40, 150]; // in-game days per real second
  CT.lang = App.settings.lang;
  var $ = function (id) { return document.getElementById(id); };

  // ------------------------------------------------------------ screens
  function show(id) {
    ['screen-menu', 'screen-new', 'screen-game'].forEach(function (s) { $(s).hidden = s !== id; });
  }
  App.showMenu = function () {
    App.S = null; show('screen-menu');
    var latest = latestSlot();
    $('menu').innerHTML = '<div class="menu-logo">' + CT.logoSVG({ shape: 'chip', h: 205, s: 80, l: 55 }, 96, 'C') + '</div>' +
      '<h1 class="title">' + t('title') + '</h1><p class="subtitle">' + t('subtitle') + '</p>' +
      '<div class="menu-btns">' +
      '<button class="btn primary big" data-act="menuNew">' + t('newGame') + '</button>' +
      (latest ? '<button class="btn big" data-act="menuContinue" data-id="' + latest + '">' + t('continueGame') + '</button>' : '') +
      '<button class="btn big" data-act="openSaves">' + t('loadGame') + '</button>' +
      '<button class="btn big" data-act="openSettings">' + t('settings') + '</button>' +
      '<button class="btn big" data-act="about">' + t('about') + '</button></div>' +
      '<p class="muted small">v' + CT.VERSION + ' · ' + t('hotkeys') + '</p>';
  };
  function safeLoad(n) {
    try { var S = CT.loadSlot(n); if (S && S._legacy) setTimeout(function () { toast(t('legacySave', { v: S._legacy }), 'warn'); }, 50); return S; } catch (err) { toast(err && err.code === 'oldSave' ? t('oldSave', { v: err.version }) : t('importFail'), 'bad'); return null; }
  }
  function latestSlot() {
    var best = 0, bt = 0;
    for (var i = 1; i <= CT.SAVE_SLOTS; i++) { var s = CT.slotInfo(i); if (s && !s.corrupt && !s.old && s.saved > bt) { bt = s.saved; best = i; } }
    return best;
  }
  App.showNew = function () {
    show('screen-new');
    var L = App.newLogo;
    var shapes = CT.LOGO_SHAPES.map(function (s) {
      return '<button class="shapebtn' + (L.shape === s ? ' active' : '') + '" data-act="logoShape" data-id="' + s + '" title="' + t('shape_' + s) + '">' + CT.logoSVG({ shape: s, h: L.h, s: L.s, l: L.l }, 34) + '</button>';
    }).join('');
    var diffs = ['easy', 'normal', 'hard'].map(function (d) {
      return '<button class="diffcard' + (App.newDiff === d ? ' active' : '') + '" data-act="diff" data-id="' + d + '"><b>' + t(d) + '</b><span>' + t(d + 'Desc') + '</span></button>';
    }).join('');
    $('newform').innerHTML = '<h1>' + t('createCompany') + '</h1>' +
      '<div class="newgrid"><div>' +
      '<label>' + t('companyName') + '</label><input id="n-name" maxlength="28" value="' + UI.esc($('n-name') ? $('n-name').value : (CT.lang === 'en' ? 'Silicon Star' : 'Кремний-Звезда')) + '">' +
      '<label>' + t('founder') + '</label><input id="n-founder" maxlength="28" value="' + UI.esc($('n-founder') ? $('n-founder').value : (CT.lang === 'en' ? 'Lil Van' : 'Лил Ван')) + '">' +
      '<label>' + t('logo') + '</label><div class="shapes">' + shapes + '</div>' +
      '<div class="slider"><label>' + t('hue') + '</label><input type="range" min="0" max="359" value="' + L.h + '" data-input="logo" data-key="h"><output>' + L.h + '</output></div>' +
      '<div class="slider"><label>' + t('sat') + '</label><input type="range" min="0" max="100" value="' + L.s + '" data-input="logo" data-key="s"><output>' + L.s + '%</output></div>' +
      '<div class="slider"><label>' + t('light') + '</label><input type="range" min="15" max="85" value="' + L.l + '" data-input="logo" data-key="l"><output>' + L.l + '%</output></div>' +
      '</div><div class="preview" id="logo-preview">' + CT.logoSVG(L, 150, ($('n-name') ? $('n-name').value : 'К')[0] || 'C') + '</div></div>' +
      '<label>' + t('difficulty') + '</label><div class="diffs">' + diffs + '</div>' +
      '<label class="check" title="' + UI.esc(t('histRivalsDesc')) + '"><input type="checkbox" id="n-hist"' + (App.settings.histRivals !== false ? ' checked' : '') + '> ' + t('histRivals') + '</label>' +
      '<p class="muted small">' + t('histRivalsDesc') + '</p>' +
      '<div class="row end"><button class="btn big" data-act="toMenu">' + t('back') + '</button><button class="btn primary big" data-act="startGame">' + t('startGame') + '</button></div>';
  };
  App.startGame = function (S) {
    App.S = S; UI.draft = null; UI.tab = 'overview'; App.paused = false; App.speedIdx = 1; App.acc = 0;
    show('screen-game');
    renderSpeed(); App.fullRender();
    $('log').innerHTML = '';
    S.news.slice(0, 6).reverse().forEach(function (n) { logLine(n); });
  };

  // ------------------------------------------------------------ rendering
  App.fullRender = function () {
    var S = App.S; if (!S) return;
    UI.renderTop(S); UI.renderTabs(S); UI.render(S);
  };
  function busy() {
    var a = document.activeElement;
    // never rebuild the tab while the player is typing, dragging a slider or in the middle of a click
    return a && a.closest && a.closest('#content') && /INPUT|SELECT|TEXTAREA/.test(a.tagName) || App.dragging || App.pointerDown;
  }
  function softRender() {
    var S = App.S; if (!S) return;
    UI.renderTop(S); UI.renderTabs(S);
    if (UI.tab === 'design') return; // design form is live-updated, never rebuilt under the user's hands
    if (busy()) return;
    var c = $('content'), y = c.scrollTop;
    UI.render(S);
    if (c.scrollTop !== y) c.scrollTop = y;
  }
  function renderSpeed() {
    $('speed').innerHTML = '<button class="btn ' + (App.paused ? 'primary' : '') + '" data-act="pause" title="Space">⏸</button>' + SPEEDS.map(function (s, i) {
      return '<button class="btn ' + (!App.paused && App.speedIdx === i ? 'primary' : '') + '" data-act="speed" data-id="' + i + '" title="' + (i + 1) + '">' + s + 'x</button>';
    }).join('') + '<button class="btn" data-act="save" title="S">💾 ' + t('save') + '</button><button class="btn" data-act="openSaves">📂</button><button class="btn" data-act="openSettings">⚙</button><button class="btn danger" data-act="quit">' + t('menu') + '</button>';
  }

  // ------------------------------------------------------------ loop
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.25, (now - last) / 1000); last = now;
    var S = App.S;
    if (S && !App.paused && !(S.gameOver && !S.endless) && !App.modalBlocking) {
      App.acc += dt * SPEEDS[App.speedIdx];
      var n = Math.floor(App.acc);
      if (n > 0) {
        App.acc -= n;
        var ev = CT.step(S, n);
        handleEvents(ev);
      }
      if (now - App.lastRender > (SPEEDS[App.speedIdx] >= 40 ? 700 : 450)) { App.lastRender = now; softRender(); }
    }
    requestAnimationFrame(frame);
  }
  function handleEvents(ev) {
    ev.forEach(function (e) {
      if (e.type === 'news') logLine({ day: App.S.day, k: e.k, p: e.p, t: e.t });
      if (e.type === 'toast') toast(CT.toastText(e), e.t);
      if (e.type === 'newYear' && App.settings.autosave && !App.S.gameOver) {
        if (CT.saveSlot(App.S, App.settings.slot)) toast(t('autosaved', { n: App.settings.slot }), 'muted');
      }
      if (e.type === 'gameOver') { App.paused = true; renderSpeed(); App.fullRender(); showGameOver(); }
    });
  }
  function logLine(n) {
    var el = $('log'); if (!el || n.t === 'flavour' && false) return;
    var li = document.createElement('li');
    li.className = 'n-' + n.t;
    li.textContent = '[' + CT.fmtDate(n.day) + '] ' + CT.newsText(App.S, n);
    el.insertBefore(li, el.firstChild);
    while (el.children.length > 40) el.removeChild(el.lastChild);
  }
  function toast(msg, cls) {
    var el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.textContent = msg;
    var box = $('toasts');
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(function () { el.classList.add('out'); }, 2600);
    setTimeout(function () { el.remove(); }, 3200);
  }
  App.toast = toast;
  App.handleEvents = function (ev) { handleEvents(ev); };

  // ------------------------------------------------------------ modals
  function modal(html, opts) {
    opts = opts || {};
    $('modal-body').innerHTML = html;
    $('modal').hidden = false;
    App.modalBlocking = !!opts.block;
    App.modalCloseable = opts.closeable !== false;
  }
  function closeModal(force) {
    if (!App.modalCloseable && force !== true) return;
    $('modal').hidden = true; App.modalBlocking = false; App.modalCloseable = true;
    // a finished game keeps its result on screen until the player picks what to do next
    if (force !== true && App.S && App.S.gameOver && !App.S.endless) setTimeout(showGameOver, 0);
  }
  App.closeModal = closeModal;
  var confirmCb = null;
  function confirmBox(msg, cb) {
    confirmCb = cb;
    modal('<p>' + msg + '</p><div class="row end"><button class="btn" data-act="closeModal">' + t('no') + '</button><button class="btn primary" data-act="confirmYes">' + t('yes') + '</button></div>', { block: true });
  }
  function openSettings() {
    var s = App.settings;
    modal('<h2>' + t('settings') + '</h2>' +
      '<div class="row"><label>' + t('language') + '</label><button class="btn ' + (s.lang === 'ru' ? 'primary' : '') + '" data-act="lang" data-id="ru">Русский</button><button class="btn ' + (s.lang === 'en' ? 'primary' : '') + '" data-act="lang" data-id="en">English</button></div>' +
      '<label class="check"><input type="checkbox" id="set-autosave"' + (s.autosave ? ' checked' : '') + '> ' + t('autosave') + '</label>' +
      '<label class="check" title="' + UI.esc(t('histRivalsDesc')) + '"><input type="checkbox" id="set-hist"' + (s.histRivals !== false ? ' checked' : '') + '> ' + t('histRivals') + ' <span class="muted small">(' + t('histRivalsSet') + ')</span></label>' +
      '<div class="row"><label>' + t('saveSlot') + '</label><select id="set-slot">' + [1, 2, 3, 4, 5].map(function (i) { return '<option value="' + i + '"' + (s.slot === i ? ' selected' : '') + '>' + t('slot', { n: i }) + '</option>'; }).join('') + '</select></div>' +
      '<p class="muted small">' + t('hotkeys') + '</p>' +
      '<div class="row end"><button class="btn primary" data-act="closeSettings">' + t('close') + '</button></div>');
  }
  function openSaves() {
    var inGame = !!App.S;
    var rows = '';
    for (var i = 1; i <= CT.SAVE_SLOTS; i++) {
      var s = CT.slotInfo(i);
      var info = !s ? '<span class="muted">' + t('empty') + '</span>' : s.corrupt ? '<span class="neg">?</span>' :
        s.old ? '<b>' + UI.esc(s.name) + '</b> · <span class="neg">' + t('oldSave', { v: s.version }) + '</span>' :
        '<b>' + UI.esc(s.name) + '</b> · ' + CT.fmtDate(s.day) + ' · ' + CT.fmtMoney(s.cash) + ' · ' + t(s.difficulty) + (s.over ? ' · ' + t('gameOver') : '') + '<br><span class="muted small">' + new Date(s.saved).toLocaleString() + '</span>';
      rows += '<div class="slotrow"><div><b>' + t('slot', { n: i }) + (App.settings.slot === i ? ' ★' : '') + '</b><div>' + info + '</div></div><div>' +
        (inGame ? '<button class="btn primary" data-act="saveTo" data-id="' + i + '">' + t('saveHere') + '</button>' : '') +
        (s && !s.corrupt && !s.old ? '<button class="btn" data-act="loadFrom" data-id="' + i + '">' + t('load') + '</button><button class="btn" data-act="exportSlot" data-id="' + i + '">' + t('export') + '</button>' : '') +
        (s ? '<button class="btn danger" data-act="deleteSlot" data-id="' + i + '">🗑</button>' : '') + '</div></div>';
    }
    modal('<h2>' + t('saveLoad') + '</h2>' + rows + '<div class="row"><label class="btn">' + t('import') + '<input type="file" accept=".json,application/json" id="import-file" hidden></label>' +
      '<button class="btn danger" data-act="clearAll">' + t('clearAll') + '</button><span class="spacer"></span><button class="btn primary" data-act="closeModal">' + t('close') + '</button></div>');
  }
  function showGameOver() {
    var S = App.S, go = S.gameOver;
    var ranking = [{ id: 'you', v: CT.valuation(S) }];
    S.rivals.filter(CT.rivalActive).forEach(function (r) { ranking.push({ id: r.id, v: r.dead ? 0 : CT.rivalValuation(S, r) }); });
    ranking.sort(function (a, b) { return b.v - a.v; });
    var pos = 1 + ranking.map(function (x) { return x.id; }).indexOf('you');
    var grade = go.reason === 'bankrupt' ? 'F' : pos === 1 ? (ranking[0].v > 3 * (ranking[1] ? ranking[1].v : 0) ? 'S' : 'A') : pos === 2 ? 'B' : pos === 3 ? 'C' : 'D';
    var stats = '<div class="kpis">' + [
      [t('date2'), CT.fmtDate(S.day)], [t('valuation'), CT.fmtMoney(CT.valuation(S))], [t('finalRank'), pos + ' / ' + ranking.length], [t('score'), CT.fmtNum(CT.score(S))],
      [t('cpusDeveloped'), S.stats.cpusDeveloped], [t('cpusSold'), CT.fmtNum(S.stats.cpusSold)], [t('totalRevenue'), CT.fmtMoney(S.stats.totalRevenue)], [t('peakCash'), CT.fmtMoney(S.stats.peakCash)], [t('grade'), grade]
    ].map(function (x) { return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>';
    var table = '<table><tbody>' + ranking.map(function (r, i) { return '<tr class="' + (r.id === 'you' ? 'mine' : '') + '"><td>' + (i + 1) + '</td><td><i class="dot" style="background:' + UI.colorOf(S, r.id) + '"></i>' + UI.esc(CT.rivalName(S, r.id)) + '</td><td>' + CT.fmtMoney(r.v) + '</td></tr>'; }).join('') + '</tbody></table>';
    modal('<h2 class="' + (go.reason === 'bankrupt' ? 'neg' : '') + '">' + (go.reason === 'bankrupt' ? t('bankrupt') : t('gameOver')) + '</h2>' +
      '<p>' + (go.reason === 'bankrupt' ? t('bankruptText', { name: UI.esc(S.company.name) }) : t('endText', { name: UI.esc(S.company.name) })) + '</p>' + stats + table +
      '<div class="row end">' + (go.reason === 'end' ? '<button class="btn" data-act="keepPlaying">' + t('keepPlaying') + '</button>' : '') +
      '<button class="btn" data-act="openSaves">' + t('loadGame') + '</button><button class="btn primary" data-act="goMenu">' + t('toMenu') + '</button></div>', { block: true, closeable: false });
  }
  App.showGameOver = showGameOver;
  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ------------------------------------------------------------ actions
  function saveTo(slot) {
    try { if (CT.saveSlot(App.S, slot)) toast(t('saved', { n: slot }), 'good'); else toast(t('storageFail'), 'bad'); }
    catch (e) { toast(t('storageFail'), 'bad'); }
  }
  function res(r) { if (r && !r.ok && r.reason) toast(t(r.reason === 'cash' ? 'notEnoughCash' : r.reason === 'limit' ? 'overLimit' : 'e_' + r.reason), 'bad'); App.fullRender(); }

  var ACT = {
    tab: function (el) { UI.tab = el.dataset.id; App.fullRender(); $('content').scrollTop = 0; },
    menuNew: function () { App.showNew(); },
    menuContinue: function (el) { var S = safeLoad(+el.dataset.id); if (S) App.startGame(S); },
    about: function () { modal('<h2>' + t('title') + '</h2><p>' + t('aboutText') + '</p><h3>' + t('srcTitle') + '</h3><div class="small">' + t('srcText') + '</div><p class="muted small">' + t('hotkeys') + '</p><div class="row end"><button class="btn primary" data-act="closeModal">OK</button></div>'); },
    toMenu: function () { App.showMenu(); },
    logoShape: function (el) { App.newLogo.shape = el.dataset.id; App.showNew(); },
    diff: function (el) { App.newDiff = el.dataset.id; App.showNew(); },
    startGame: function () {
      var name = ($('n-name').value || '').trim() || 'Silicon Star', founder = ($('n-founder').value || '').trim() || 'Founder';
      var hist = $('n-hist') ? $('n-hist').checked : App.settings.histRivals !== false;
      App.settings.histRivals = hist; CT.saveSettings(App.settings);
      App.startGame(CT.newGame({ name: name, founder: founder, difficulty: App.newDiff, logo: Object.assign({}, App.newLogo), histRivals: hist }));
    },
    licenseX86: function () { res(CT.licenseX86(App.S)); },
    pause: function () { App.paused = !App.paused; renderSpeed(); },
    speed: function (el) { App.speedIdx = +el.dataset.id; App.paused = false; renderSpeed(); },
    save: function () { if (App.S) saveTo(App.settings.slot); },
    quit: function () { confirmBox(t('confirmMenu'), function () { App.showMenu(); }); },
    openSettings: openSettings, openSaves: openSaves, closeModal: function () { closeModal(); },
    confirmYes: function () { var cb = confirmCb; confirmCb = null; closeModal(true); if (cb) cb(); },
    closeSettings: function () {
      App.settings.autosave = $('set-autosave').checked; App.settings.slot = +$('set-slot').value; App.settings.histRivals = $('set-hist').checked;
      CT.saveSettings(App.settings); closeModal();
    },
    lang: function (el) {
      App.settings.lang = CT.lang = el.dataset.id; App.settings.autosave = $('set-autosave').checked; App.settings.slot = +$('set-slot').value; App.settings.histRivals = $('set-hist').checked;
      CT.saveSettings(App.settings); document.documentElement.lang = CT.lang;
      if (App.S) { renderSpeed(); App.fullRender(); $('log').innerHTML = ''; App.S.news.slice(0, 20).reverse().forEach(logLine); }
      else if (!$('screen-new').hidden) App.showNew(); else App.showMenu();
      openSettings();
    },
    saveTo: function (el) { var n = +el.dataset.id; var go = function () { saveTo(n); openSaves(); }; if (CT.slotInfo(n)) confirmBox(t('confirmOverwrite', { n: n }), go); else go(); },
    loadFrom: function (el) { var S = safeLoad(+el.dataset.id); closeModal(true); if (S) { App.startGame(S); if (S.gameOver && !S.endless) { App.paused = true; renderSpeed(); showGameOver(); } } },
    exportSlot: function (el) { var j = CT.exportSlot(+el.dataset.id); if (j) download('chip-tycoon-slot' + el.dataset.id + '.json', j); },
    deleteSlot: function (el) { CT.deleteSlot(+el.dataset.id); openSaves(); if (!App.S) App.showMenu(); },
    clearAll: function () { confirmBox(t('confirmClear'), function () { CT.clearAllSlots(); if (!App.S) App.showMenu(); openSaves(); }); },
    keepPlaying: function () { App.S.endless = true; closeModal(true); App.paused = false; renderSpeed(); },
    goMenu: function () { closeModal(true); App.showMenu(); },
    // game actions
    rdBudget: function () { CT.setRdBudget(App.S, $('rd-budget').value); App.fullRender(); },
    research: function (el) { res(CT.startResearch(App.S, el.dataset.cat, el.dataset.id)); },
    startDesign: function () {
      var d = UI.ensureDraft(App.S);
      var r = CT.startDesign(App.S, Object.assign({}, d));
      if (r.ok) { UI.draft = Object.assign({}, d, { name: '' }); toast('✓ ' + r.project.name, 'good'); UI.tab = 'progress'; }
      res(r);
    },
    cancelProject: function (el) { var p = App.S.projects.filter(function (x) { return x.id === +el.dataset.id; })[0]; if (p) confirmBox(t('confirmCancel', { name: UI.esc(p.name) }), function () { CT.cancelProject(App.S, p.id); App.fullRender(); }); },
    prodFilter: function (el) { UI.prodFilter = el.dataset.id; App.fullRender(); },
    setPrice: function (el) { CT.setPrice(App.S, +el.dataset.id, +$('price-' + el.dataset.id).value); App.fullRender(); },
    optPrice: function (el) { var p = CT.prodById(App.S, +el.dataset.id); if (p) { CT.setPrice(App.S, p.id, CT.bestPrice(App.S, p, p.price)); App.fullRender(); } },
    discontinue: function (el) { CT.discontinue(App.S, +el.dataset.id); App.fullRender(); },
    resume: function (el) { CT.resume(App.S, +el.dataset.id); App.fullRender(); },
    deleteProduct: function (el) { var p = CT.prodById(App.S, +el.dataset.id); if (p) confirmBox(t('confirmDelete', { name: UI.esc(p.name) }), function () { CT.deleteProduct(App.S, p.id); App.fullRender(); }); },
    marketSeg: function (el) { UI.marketSeg = el.dataset.id; App.fullRender(); },
    campaign: function (el) { res(CT.startCampaign(App.S, el.dataset.id)); },
    expand: function () { res(CT.expandFab(App.S, +$('fab-add').value)); },
    sellLines: function () { res(CT.sellFab(App.S, +$('fab-sell').value)); },
    range: function (el) { UI.chartRange = el.dataset.id; App.fullRender(); },
    loan: function () { res(CT.takeLoan(App.S, +$('loan-amt').value)); },
    repay: function () { res(CT.repayLoan(App.S, +$('loan-amt').value)); },
    toggleLog: function (el) { var b = $('logbox'); b.classList.toggle('collapsed'); el.textContent = b.classList.contains('collapsed') ? '▴' : '▾'; },
    newsFilter: function (el) { UI.newsFilter = el.dataset.id; App.fullRender(); }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (el && !el.disabled && ACT[el.dataset.act]) { e.preventDefault(); ACT[el.dataset.act](el, e); return; }
    if (e.target.id === 'modal') closeModal();
  });
  document.addEventListener('input', function (e) {
    var el = e.target, k = el.dataset && el.dataset.input; if (!k) return;
    var S = App.S;
    if (k === 'design') UI.onDesignInput(S, el.dataset.key, el.value);
    else if (k === 'dname') UI.ensureDraft(S).name = el.value;
    else if (k === 'dbrand') UI.ensureDraft(S).brand = el.value;
    else if (k === 'dsmt') { UI.ensureDraft(S).smt = el.checked; UI.updateDesignEst(S); }
    else if (k === 'invest') {
      CT.setInvest(S, +el.dataset.id, +el.value);
      var p = S.projects.filter(function (x) { return x.id === +el.dataset.id; })[0];
      var bonus = 1 + 0.25 * Math.min(1, S.company.rdBudget / CT.labRef(S));
      if (p) $('inv-' + p.id).textContent = t('investHint', { m: p.invest.toFixed(2), c: CT.fmtMoney(p.baseDaily * p.invest), s: (Math.pow(p.invest, 0.75) * bonus).toFixed(2) });
    }
    else if (k === 'fabAdd') $('fab-add-cost').textContent = t('costLbl') + ': ' + CT.fmtMoney(CT.lineCost(S) * Math.max(0, +el.value | 0));
    else if (k === 'fabSell') $('fab-sell-rec').textContent = t('recoup') + ': ' + CT.fmtMoney(CT.lineCost(S) * 0.35 * Math.max(0, +el.value | 0));
    else if (k === 'logo') {
      App.newLogo[el.dataset.key] = +el.value;
      el.nextElementSibling.textContent = el.value + (el.dataset.key === 'h' ? '' : '%');
      $('logo-preview').innerHTML = CT.logoSVG(App.newLogo, 150, ($('n-name').value || 'C')[0]);
      document.querySelectorAll('.shapebtn').forEach(function (b) { b.innerHTML = CT.logoSVG({ shape: b.dataset.id, h: App.newLogo.h, s: App.newLogo.s, l: App.newLogo.l }, 34); });
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target, k = el.dataset && el.dataset.input;
    if (k === 'dsel') UI.onDesignSelect(App.S, el.dataset.key, el.value);
    if (k === 'lines') { CT.setLines(App.S, +el.dataset.id, +el.value); el.blur(); App.fullRender(); }
    if (el.id === 'import-file' && el.files[0]) {
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var slot = 0; for (var i = 1; i <= CT.SAVE_SLOTS; i++) if (!CT.slotInfo(i)) { slot = i; break; }
          if (!slot) slot = App.settings.slot;
          CT.importToSlot(slot, rd.result); toast(t('importOk', { n: slot }), 'good'); openSaves(); if (!App.S) App.showMenu();
        } catch (err) { toast(err && err.code === 'oldSave' ? t('oldSave', { v: err.version }) : t('importFail'), 'bad'); }
      };
      rd.readAsText(el.files[0]);
    }
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'n-name') { $('logo-preview').innerHTML = CT.logoSVG(App.newLogo, 150, (e.target.value || 'C')[0]); } });
  document.addEventListener('pointerdown', function (e) { App.pointerDown = true; if (e.target.type === 'range') App.dragging = true; });
  document.addEventListener('pointerup', function () { App.dragging = false; App.pointerDown = false; });
  document.addEventListener('pointercancel', function () { App.dragging = false; App.pointerDown = false; });

  document.addEventListener('keydown', function (e) {
    var typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox';
    if (e.key === 'Escape') { if (!$('modal').hidden) closeModal(); else if (typing) document.activeElement.blur(); return; }
    if (typing || !App.S || !$('modal').hidden) return;
    if (e.code === 'Space') { e.preventDefault(); ACT.pause(); }
    else if (/^[1-5]$/.test(e.key)) ACT.speed({ dataset: { id: +e.key - 1 } });
    else if (e.key === 's' || e.key === 'S' || e.key === 'ы' || e.key === 'Ы') { e.preventDefault(); ACT.save(); }
  });
  G.addEventListener('resize', function () { if (App.S) UI.render(App.S); });

  document.documentElement.lang = CT.lang;
  App.showMenu();
  requestAnimationFrame(frame);
})(window);
