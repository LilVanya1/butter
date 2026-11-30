/* Chip Tycoon — saving/loading: 5 localStorage slots, JSON export/import. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};
  var KEY = 'chipTycoon.slot.';
  var SETTINGS = 'chipTycoon.settings';

  CT.serialize = function (S) {
    var copy = {};
    Object.keys(S).forEach(function (k) { if (k[0] !== '_') copy[k] = S[k]; });
    // 6 significant digits are plenty and keep saves small enough for 5 localStorage slots
    return JSON.stringify({ app: 'chip-tycoon', version: CT.VERSION, format: CT.SAVE_FORMAT, saved: Date.now(), state: copy }, function (k, v) {
      return (typeof v === 'number' && !Number.isInteger(v) && isFinite(v)) ? +v.toPrecision(6) : v;
    });
  };
  CT.deserialize = function (json) {
    var o = typeof json === 'string' ? JSON.parse(json) : json;
    if (!o || o.app !== 'chip-tycoon' || !o.state || typeof o.state.day !== 'number' || !o.state.company) throw new Error('bad save');
    // v1 saves used inflating 1971-based dollars and a different cost model: they cannot be converted faithfully
    if ((o.format || 1) < CT.MIN_SAVE_FORMAT) { var err = new Error('old save'); err.code = 'oldSave'; err.version = o.version || '1.x'; throw err; }
    var S = o.state;
    S._events = [];
    // v2.0 (format 2) saves predate historical rivals: keep their procedural rivals and flag them for a one-time warning
    if ((o.format || 1) < CT.SAVE_FORMAT) { S.histRivals = false; S._legacy = o.version || '2.0'; }
    S.histRivals = !!S.histRivals;
    // 2.1.0 saves made before the x86 events: add the platform state, past events applied silently
    if (S.histRivals && !S.x86 && CT.x86Init) CT.x86Init(S, CT.yearFrac(S.day));
    // silent migration: historical companies added after the save was made (embedded vendors) join the game
    if (S.histRivals && CT.HIST_COMPANIES) {
      var yfNow = CT.yearFrac(S.day);
      CT.HIST_COMPANIES.forEach(function (c) {
        if (c.exit <= yfNow || S.rivals.some(function (r) { return r.id === c.id; })) return;
        var r = CT.initRival(S, Object.assign({ hist: true, lag: 0.3, prefix: '' }, c));
        // skip scripted chips that are more than 3 years old
        CT.histChipsOf(c.id).forEach(function (h) { if (h.yf < yfNow - 3) r.chipPtr++; });
        S.rivals.push(r);
      });
    }
    // forward-compat defaults
    S.events = S.events || []; S.news = S.news || []; S.history = S.history || []; S.shareHist = S.shareHist || [];
    S.segStats = S.segStats || {}; S.lastShares = S.lastShares || {};
    return S;
  };

  function store() { try { return G.localStorage || null; } catch (e) { return null; } }
  CT.saveSlot = function (S, slot) {
    var ls = store(); if (!ls) return false;
    ls.setItem(KEY + slot, CT.serialize(S));
    return true;
  };
  CT.loadSlot = function (slot) {
    var ls = store(); if (!ls) return null;
    var j = ls.getItem(KEY + slot); if (!j) return null;
    return CT.deserialize(j);
  };
  CT.slotInfo = function (slot) {
    var ls = store(); if (!ls) return null;
    var j = ls.getItem(KEY + slot); if (!j) return null;
    try {
      var o = JSON.parse(j), S = o.state;
      return { name: S.company.name, day: S.day, cash: S.company.cash, saved: o.saved, difficulty: S.difficulty, over: !!S.gameOver,
        old: (o.format || 1) < CT.MIN_SAVE_FORMAT, legacy: (o.format || 1) < CT.SAVE_FORMAT, hist: !!S.histRivals, version: o.version || '1.x' };
    } catch (e) { return { corrupt: true }; }
  };
  CT.deleteSlot = function (slot) { var ls = store(); if (ls) ls.removeItem(KEY + slot); };
  CT.exportSlot = function (slot) { var ls = store(); return ls ? ls.getItem(KEY + slot) : null; };
  CT.importToSlot = function (slot, json) { var S = CT.deserialize(json); CT.saveSlot(S, slot); return S; };
  CT.clearAllSlots = function () { for (var i = 1; i <= CT.SAVE_SLOTS; i++) CT.deleteSlot(i); };

  CT.loadSettings = function () {
    var def = { lang: 'ru', autosave: true, slot: 1, histRivals: true };
    var ls = store(); if (!ls) return def;
    try { var o = JSON.parse(ls.getItem(SETTINGS) || '{}'); Object.keys(def).forEach(function (k) { if (o[k] === undefined) o[k] = def[k]; }); return o; } catch (e) { return def; }
  };
  CT.saveSettings = function (o) { var ls = store(); if (ls) ls.setItem(SETTINGS, JSON.stringify(o)); };
})(typeof window !== 'undefined' ? window : globalThis);
