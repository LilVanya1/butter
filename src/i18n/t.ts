import { getLang } from './lang';
import { STR } from './dict';

export function t(key: string, p?: Record<string, string | number | undefined>): string {
  const e = (STR as Record<string, readonly [string, string] | undefined>)[key];
  let s = e ? e[getLang() === 'en' ? 1 : 0] : key;
  if (p) s = s.replace(/\{(\w+)\}/g, (m, k: string) => (p[k] !== undefined ? String(p[k]) : m));
  return s;
}
