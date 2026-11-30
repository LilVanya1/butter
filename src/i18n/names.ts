import { MARKETING } from '../data/marketing';
import { archById, nodeById, pkgById, transById } from '../data/lookup';
import type { TechCat } from '../types/ids';
import type { GameState } from '../types/state';
import { getLang } from './lang';
import { t } from './t';

export function techName(cat: TechCat | string, id: string): string {
  const en = getLang() === 'en';
  if (cat === 'node') { const n = nodeById(id); return en ? n.labelEn : n.label; }
  if (cat === 'trans') { const tr = transById(id); return (!en && tr.nameRu) || tr.name; }
  if (cat === 'pkg') return pkgById(id).name;
  if (cat === 'arch') { const a = archById(id); return a ? ((!en && a.nameRu) || a.name) : id; }
  return id;
}

export function segName(id: string): string {
  return t('seg_' + id);
}

export function mktName(id: string): string {
  const m = MARKETING.filter((x) => x.id === id)[0];
  return m ? (getLang() === 'en' ? m.name : m.nameRu) : id;
}

export function companyName(S: GameState, id: string): string {
  if (id === 'you') return S.company.name;
  const r = S.rivals.filter((x) => x.id === id)[0];
  return r ? r.name : id;
}
