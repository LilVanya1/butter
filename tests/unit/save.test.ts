import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { SAVE_FORMAT } from '../../src/data/meta';
import { SaveError, deserialize, serialize } from '../../src/sim/save/codec';
import {
  autosave, clearAllSlots, deleteSlot, exportSlot, importToSlot, loadSettings, loadSlot, saveSettings, saveSlot, slotInfo,
} from '../../src/sim/save/storage';
import { step } from '../../src/sim/tick/day';
import { newGame } from '../../src/sim/tick/new-game';

function mockStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear() { map.clear(); },
    getItem(k: string) { return map.has(k) ? map.get(k)! : null; },
    key(i: number) { return [...map.keys()][i] ?? null; },
    removeItem(k: string) { map.delete(k); },
    setItem(k: string, v: string) { map.set(k, v); },
  };
}

describe('save codec and localStorage storage', () => {
  const origLs = (globalThis as { localStorage?: Storage }).localStorage;

  afterEach(() => {
    if (origLs === undefined) delete (globalThis as { localStorage?: Storage }).localStorage;
    else (globalThis as { localStorage?: Storage }).localStorage = origLs;
  });

  it('preserves future autosaves and survives a full disk without losing a valid slot', () => {
    const ls = mockStorage();
    Object.defineProperty(globalThis,'localStorage',{value:ls,configurable:true,writable:true});
    const S = newGame({seed:17});
    for (const n of [101,102,103]) ls.setItem('chipTycoon.slot.'+n,'{"format":8}');
    expect(autosave(S)).toBe(0);
    expect(ls.getItem('chipTycoon.slot.101')).toBe('{"format":8}');
    ls.removeItem('chipTycoon.slot.102');
    expect(autosave(S)).toBe(102);
    const before = exportSlot(102);
    ls.setItem = () => { throw Error('quota'); };
    step(S,2);
    expect(autosave(S)).toBe(0);
    expect(exportSlot(102)).toBe(before);
    expect(saveSlot(S, 1)).toBe(false);
    expect(() => saveSettings(loadSettings())).not.toThrow();
    expect(() => importToSlot(1, before!)).toThrow('Storage unavailable');
    expect(slotInfo(1)).toBeNull();
    ls.getItem = () => { throw Error('blocked'); };
    expect(loadSettings().lang).toBe('en');
    expect(loadSlot(102)).toBeNull();
    expect(slotInfo(102)).toBeNull();
    expect(exportSlot(102)).toBeNull();
  });

  it('serialize strips underscore keys and rejects invalid/old formats', () => {
    const S = newGame({ difficulty: 'normal', seed: 50, histRivals: true, name: 'SaveCo', founder: 'F' });
    S._events = [{ type: 'toast', k: 'x' }];
    S._legacy = 'test';
    const raw = serialize(S);
    const parsed = JSON.parse(raw);
    expect(parsed.format).toBe(SAVE_FORMAT);
    expect(()=>deserialize({...parsed,format:SAVE_FORMAT+1})).toThrow('newer format');
    expect(parsed.state._events).toBeUndefined();
    expect(parsed.state._legacy).toBeUndefined();

    expect(() => deserialize('not-json')).toThrow();
    expect(() => deserialize({ app: 'other', state: S })).toThrow(SaveError);
    let code = '';
    try { deserialize({ app: 'chip-tycoon', format: 1, version: '1.0', state: S }); } catch (e) { code = (e as SaveError).code || ''; }
    expect(code).toBe('oldSave');
  });

  it('migrates real 0.0.1b, 0.0.2b, and 0.0.3b fixture saves cleanly', () => {
    const fixtures = [
      'save-0.0.1b-normal-1990.json',
      'save-0.0.1b-easy-2004.json',
      'save-0.0.2b-normal-1993.json',
      'save-0.0.2b-hard-2006.json',
      'save-0.0.3b-incident-1990.json',
    ];
    for (const f of fixtures) {
      const json = readFileSync(new URL(`../fixtures/${f}`, import.meta.url), 'utf8');
      const S = deserialize(json);
      expect(S.rnd, f).toBeDefined();
      expect(S.fun, f).toBeDefined();
      expect(S.fun.inc, f).toBeNull();
      expect(S.contracts, f).toBeDefined();
      expect(S.platform, f).toBeDefined();
      expect(S.foundry, f).toBeDefined();
      expect(S.reg, f).toBeDefined();
      step(S, 30);
      expect(Number.isFinite(S.company.cash), f).toBe(true);
    }

    // Format 5 (0.0.3b) mid-2000s migration check
    const base = JSON.parse(readFileSync(new URL('../fixtures/save-0.0.3b-incident-1990.json', import.meta.url), 'utf8'));
    base.format = 5;
    base.version = '0.0.3b';
    base.state.day = Math.round((2005 - 1971) * 365);
    delete base.state.contracts;
    delete base.state.platform;
    delete base.state.foundry;
    delete base.state.reg;
    const migrated = deserialize(JSON.stringify(base));
    expect(migrated.contracts).toBeDefined();
    expect(migrated.platform?.sockets.length).toBeGreaterThanOrEqual(1);
    expect(migrated.foundry?.bizModel).toBe('idm');
    expect(migrated.reg?.active).toBeNull();
    step(migrated, 60);
    expect(Number.isFinite(migrated.company.cash)).toBe(true);
  });

  it('storage CRUD handles slots, corrupt JSON, settings, and missing storage', () => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
    const S = newGame({ difficulty: 'easy', seed: 51, histRivals: false, name: 'LS', founder: 'F' });
    expect(saveSlot(S, 1)).toBe(false);
    expect(loadSlot(1)).toBeNull();
    expect(loadSettings().lang).toBe('en');

    const ls = mockStorage();
    (globalThis as { localStorage?: Storage }).localStorage = ls;
    expect(loadSettings().lang).toBe('en');
    expect(saveSlot(S, 1)).toBe(true);
    expect(slotInfo(1)?.name).toBe('LS');
    expect(loadSlot(1)?.company.name).toBe('LS');
    expect(exportSlot(1)).toBeTruthy();

    ls.setItem('chipTycoon.slot.2', '{broken');
    expect(slotInfo(2)?.corrupt).toBe(true);

    const exported = exportSlot(1)!;
    const imp = importToSlot(3, exported);
    expect(imp.company.name).toBe('LS');
    deleteSlot(1);
    expect(slotInfo(1)).toBeNull();
    clearAllSlots();
    expect(slotInfo(3)).toBeNull();

    saveSettings({ lang: 'en', autosave: false, slot: 4, histRivals: false });
    expect(loadSettings()).toEqual({ lang: 'en', autosave: false, slot: 4, histRivals: false });
    ls.setItem('chipTycoon.settings', JSON.stringify({ lang: 'ru', autosave: true, slot: 1, histRivals: true, jokes: false }));
    expect(loadSettings()).toEqual({ lang: 'ru', autosave: true, slot: 1, histRivals: true });
  });

  it('T-28 audit 058 #1: autosave rotates through 101..103 and never touches manual slots', () => {
    const ls = mockStorage();
    (globalThis as { localStorage?: Storage }).localStorage = ls;
    const S = newGame({ difficulty: 'normal', seed: 7, histRivals: false, name: 'Manual', founder: 'F' });
    for (let i = 1; i <= 5; i++) saveSlot(S, i);
    const manual = [1, 2, 3, 4, 5].map((i) => ls.getItem('chipTycoon.slot.' + i));
    let clock = 1000;
    const real = Date.now;
    Date.now = () => clock;
    try {
      const used: number[] = [];
      for (let k = 0; k < 7; k++) {
        clock += 10;
        S.day = 100 + k;
        used.push(autosave(S));
      }
      expect(used).toEqual([101, 102, 103, 101, 102, 103, 101]);
    } finally {
      Date.now = real;
    }
    expect([1, 2, 3, 4, 5].map((i) => ls.getItem('chipTycoon.slot.' + i))).toEqual(manual);
    expect(slotInfo(101)?.day).toBe(106);
    clearAllSlots();
    expect(slotInfo(101)).toBeNull();
  });

  it('0.0.6b format 6 → 7 migration converts brand strings, empty-brand chips, and trailing Rev.N safely', () => {
    const raw6 = JSON.parse(readFileSync(new URL('../fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8'));
    raw6.format = 6;
    raw6.version = '0.0.5b';
    delete raw6.state.series;
    delete raw6.state.lineups;
    const prods = raw6.state.products as Array<{ name: string; brand: string }>;
    if (prods[0]) { prods[0].brand = 'Sever'; prods[0].name = 'Sever 86-16 Rev.2'; }
    if (prods[1]) { prods[1].brand = ''; prods[1].name = 'PlainChip'; }
    raw6.state.projects = [1, 2].map((id) => ({
      id, started: 0, name: 'Pending', spec: { ...raw6.state.products[0].spec, name: 'Pending' },
    }));
    const migrated = deserialize(JSON.stringify(raw6));
    expect(migrated.projects.map((p) => p.name)).toEqual(['Pending', 'Pending-2']);
    expect(migrated.projects[1].spec.name).toBe('Pending-2');
    expect(migrated.series?.some((s) => s.name === 'Sever' && !s.system)).toBe(true);
    const p0 = migrated.products[0];
    expect(p0.name).toBe('Sever 86-16');
    expect(p0.rev).toBe('2');
    expect(migrated.series?.find((s) => s.id === p0.seriesId)?.name).toBe('Sever');
    if (prods[1]) {
      const p1 = migrated.products[1];
      expect(migrated.series?.find((s) => s.id === p1.seriesId)?.system).toBe('none');
    }
    const reserialized = serialize(migrated);
    expect(JSON.parse(reserialized).format).toBe(7);
    expect(serialize(deserialize(reserialized)).replace(/"saved":\d+/, '')).toBe(reserialized.replace(/"saved":\d+/, ''));
  });
});
