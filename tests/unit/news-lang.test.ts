// Every news line the engine produces in a long game renders fully in both languages: no Cyrillic in English,
// no unresolved {placeholders}. Found: rival launch news were baked in Russian inside the sim (worker has no language).
import { afterAll, describe, expect, it } from 'vitest';
import * as CT from '../../src/sim/index.ts';
import { newsText } from '../../src/i18n/news.ts';
import { getLang, setLang } from '../../src/i18n/lang.ts';
import { makeBot } from '../bot.ts';

describe('news render in ru and en', () => {
  const lang0 = getLang();
  afterAll(() => setLang(lang0));
  it('a 1971→2000 game: every news item is complete in both languages', () => {
    const S = CT.newGame({ difficulty: 'normal', seed: 7, histRivals: true, name: 'NewsCo', founder: 'N' } as never);
    const bot = makeBot(S, 'bot');
    const all: typeof S.news = [];
    while (CT.gameYear(S) < 2000 && !S.gameOver) { if (S.day % 30 === 1) bot(); CT.step(S, 1); if (S.news.length) { all.push(...S.news.filter((n) => n.day === S.day)); } }
    const kinds = new Set(all.map((n) => n.k));
    expect(kinds.size).toBeGreaterThan(20);
    const bad: string[] = [];
    for (const lang of ['en', 'ru'] as const) {
      setLang(lang);
      for (const n of all) {
        const s = newsText(S, n);
        if (/\{\w+\}/.test(s)) bad.push(`${lang} ${n.k}: ${s}`);
        if (lang === 'en' && /[а-яё]{2,}/i.test(s)) bad.push(`en ${n.k}: ${s}`);
        if (!s && n.k !== 'world') bad.push(`${lang} ${n.k}: empty`);
      }
    }
    expect([...new Set(bad)].slice(0, 20)).toEqual([]);
  }, 120_000);
});
