import { AUTO_SLOTS, SAVE_SLOTS, SAVE_FORMAT } from '../../data/meta';
import type { GameState } from '../../types/state';
import type { Lang } from '../../types/ids';
import { deserialize, serialize } from './codec';

const KEY = 'chipTycoon.slot.';
const SETTINGS = 'chipTycoon.settings';

export interface Settings {
  scale?: number;
  numbers?: 'full'|'short';
  dateStyle?: 'numeric'|'long';
  sound?: boolean;
  reducedMotion?: boolean;
  lang: Lang;
  autosave: boolean;
  slot: number;
  histRivals: boolean;
}

export interface SlotInfo {
  name?: string;
  day?: number;
  cash?: number;
  saved?: number;
  difficulty?: string;
  over?: boolean;
  old?: boolean;
  legacy?: boolean;
  hist?: boolean;
  version?: string;
  corrupt?: boolean;
  title?:string;
  models?:number;
  families?:number;
  future?:boolean;
}

function store(): Storage | null {
  try { return globalThis.localStorage || null; } catch { return null; }
}

function read(key: string) {
  try { return store()?.getItem(key) ?? null; } catch { return null; }
}

function write(key: string, value: string, notify = true): boolean {
  const ls = store();
  try {
    if (ls) {
      ls.setItem(key, value);
      return true;
    }
  } catch { /* Browser policy or quota can block writes even when reads work. */ }
  if (notify) globalThis.dispatchEvent?.(new Event('chiptycoon-storage-failed'));
  return false;
}

export function saveSlot(S: GameState, slot: number): boolean {
  return write(KEY + slot, serialize(S), !isAutoSlot(slot));
}

export function loadSlot(slot: number): GameState | null {
  const ls = store();
  if (!ls) return null;
  const j = read(KEY + slot);
  if (!j) return null;
  return deserialize(j);
}

export function slotInfo(slot: number): SlotInfo | null {
  const ls = store();
  if (!ls) return null;
  const j = read(KEY + slot);
  if (!j) return null;
  try {
    const o = JSON.parse(j) as { format?: number; saved?: number; version?: string; state: GameState };
    const S = o.state;
    if((o.format??0)>SAVE_FORMAT) return {future:true,version:o.version};
    return {
      title:read(KEY+slot+'.title')??undefined, models:S.products.length, families:S.series?.filter(x=>!x.system).length??0,
      name: S.company.name, day: S.day, cash: S.company.cash, saved: o.saved, difficulty: S.difficulty, over: !!S.gameOver,
      old: (o.format || 1) < 2, legacy: (o.format || 1) < 3, hist: !!S.histRivals, version: o.version || '1.x',
    };
  } catch { return { corrupt: true }; }
}

export function nameSlot(slot:number,title:string){
  write(KEY+slot+'.title',title.trim().slice(0,40));
}

export function deleteSlot(slot: number): void {
  const ls = store();
  try { ls?.removeItem(KEY + slot); ls?.removeItem(KEY+slot+'.title'); }
  catch { globalThis.dispatchEvent?.(new Event('chiptycoon-storage-failed')); }
}

export function exportSlot(slot: number): string | null {
  return read(KEY + slot);
}

export function importToSlot(slot: number, json: string): GameState {
  const S = deserialize(json);
  if (!saveSlot(S, slot)) throw new Error('Storage unavailable');
  return S;
}

export function clearAllSlots(): void {
  for (let i = 1; i <= SAVE_SLOTS; i++) deleteSlot(i);
  for (const a of AUTO_SLOTS) deleteSlot(a);
}

export const isAutoSlot = (slot: number): boolean => (AUTO_SLOTS as readonly number[]).includes(slot);

/** T-28: autosave never writes a manual slot. It fills an empty autosave slot first, then overwrites the oldest one. */
export function autosave(S: GameState): number {
  try {
    const saved = rotateAutosave(S);
    if (saved) return saved;
  } catch {
    // A blocked or full localStorage must never interrupt the simulation.
  }
  globalThis.dispatchEvent?.(new Event('chiptycoon-autosave-failed'));
  return 0;
}

function rotateAutosave(S: GameState): number {
  let pick: number | undefined;
  let oldest = Infinity;
  for (const a of AUTO_SLOTS) {
    const s = slotInfo(a);
    if (!s) { pick = a; break; }
    // Never overwrite saves from a newer release during automatic rotation.
    if (s.future) continue;
    const t = s.corrupt ? -1 : s.saved || 0;
    if (t < oldest) { oldest = t; pick = a; }
  }
  if (pick === undefined) return 0;
  return saveSlot(S, pick) ? pick : 0;
}

export function loadSettings(): Settings {
  const def: Settings = { lang: 'en', autosave: true, slot: 1, histRivals: true };
  const ls = store();
  if (!ls) return def;
  try {
    const o = JSON.parse(ls.getItem(SETTINGS) || '{}') as Partial<Settings>;
    return {
      ...(o.scale && [90,100,110,125].includes(o.scale)?{scale:o.scale}:{}),
      ...(o.numbers==='full'||o.numbers==='short'?{numbers:o.numbers}:{}),
      ...(o.dateStyle==='numeric'||o.dateStyle==='long'?{dateStyle:o.dateStyle}:{}),
      ...(typeof o.sound==='boolean'?{sound:o.sound}:{}),
      ...(typeof o.reducedMotion==='boolean'?{reducedMotion:o.reducedMotion}:{}),
      lang: o.lang === 'en' || o.lang === 'ru' ? o.lang : def.lang,
      autosave: typeof o.autosave === 'boolean' ? o.autosave : def.autosave,
      slot: typeof o.slot === 'number' ? o.slot : def.slot,
      histRivals: typeof o.histRivals === 'boolean' ? o.histRivals : def.histRivals,
    };
  } catch { return def; }
}

export function saveSettings(o: Settings): void {
  write(SETTINGS, JSON.stringify(o));
}
