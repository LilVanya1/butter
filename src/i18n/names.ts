import { MARKETING } from '../data/marketing';
import { archById, nodeById, pkgById, transById } from '../data/lookup';
import { MEMGENS } from '../data/memgen';
import { FEATS } from '../data/features';
import { PROCS } from '../data/process';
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
  if (cat === 'mem') return MEMGENS.find((m) => m.id === id)?.name || id;
  if (cat === 'feat' || cat === 'proc') {
    const f = (cat === 'feat' ? FEATS : PROCS).find((m) => m.id === id);
    return f ? ((!en && f.nameRu) || f.name) : id;
  }
  return id;
}

export function segName(id: string): string {
  return t('seg_' + id);
}

export function mktName(id: string): string {
  const m = MARKETING.filter((x) => x.id === id)[0];
  return m ? (getLang() === 'en' ? m.name : m.nameRu) : id;
}

export function nodeNmText(nm: number): string {
  const en = getLang() === 'en';
  return nm >= 1000 ? nm / 1000 + (en ? ' µm' : ' мкм') : nm + (en ? ' nm' : ' нм');
}

export function companyName(S: GameState, id: string): string {
  if (id === 'you') return S.company.name;
  const r = S.rivals.filter((x) => x.id === id)[0];
  return r ? r.name : id;
}
