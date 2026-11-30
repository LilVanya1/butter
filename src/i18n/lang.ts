import type { Lang } from '../types/ids';

let lang: Lang = 'ru';

export function getLang(): Lang {
  return lang;
}

export function setLang(next: Lang): void {
  lang = next;
}
