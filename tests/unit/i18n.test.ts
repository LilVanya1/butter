import { afterEach, describe, expect, it } from 'vitest';
import { STR } from '../../src/i18n/dict';
import { getLang, setLang } from '../../src/i18n/lang';
import { mktName, segName, techName } from '../../src/i18n/names';
import { newsText, toastText } from '../../src/i18n/news';
import { t } from '../../src/i18n/t';
import { TECH_CATS, TECH_LISTS, newGame } from '../../src/sim';
import { techEffect } from '../../src/ui/research/effects';
import { MARKETING } from '../../src/data/marketing';
import { SEGMENTS } from '../../src/data/segments';
import { WORLD_EVENTS, FLAVOUR } from '../../src/data/world';
import { ACHIEVEMENTS } from '../../src/data/achievements';
import type { Lang } from '../../src/types/ids';

const LANGS: Lang[] = ['ru', 'en'];
const placeholders = (s: string) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();

describe('i18n completeness and parity', () => {
  afterEach(() => setLang('ru'));

  it('every STR entry has non-empty ru/en strings with matching placeholders', () => {
    for (const [key, pair] of Object.entries(STR)) {
      expect(Array.isArray(pair) && pair.length === 2, key).toBe(true);
      expect(pair[0].trim().length, `${key} [ru]`).toBeGreaterThan(0);
      expect(pair[1].trim().length, `${key} [en]`).toBeGreaterThan(0);
      expect(placeholders(pair[0]), `${key} placeholders`).toEqual(placeholders(pair[1]));
    }
  });

  it('t() interpolates placeholders and falls back cleanly on unknown keys', () => {
    setLang('en');
    expect(getLang()).toBe('en');
    expect(t('slot', { n: 2 })).toBe('Slot 2');
    expect(t('nonexistent_key')).toBe('nonexistent_key');
    setLang('ru');
    expect(t('slot', { n: 2 })).toBe('Слот 2');
  });

  it('every tech, segment, marketing tier, and achievement renders in both ru and en', () => {
    for (const lang of LANGS) {
      setLang(lang);
      for (const cat of TECH_CATS) {
        for (const item of TECH_LISTS[cat]) {
          const name = techName(cat, item.id);
          const eff = techEffect(cat, item.id);
          expect(name.trim().length, `${lang} techName ${cat}:${item.id}`).toBeGreaterThan(0);
          expect(eff.trim().length, `${lang} techEffect ${cat}:${item.id}`).toBeGreaterThan(0);
          expect(eff, `${lang} techEffect unreplaced ${cat}:${item.id}`).not.toMatch(/\{\w+\}/);
        }
      }
      for (const seg of SEGMENTS) expect(segName(seg.id)).not.toBe('seg_' + seg.id);
      for (const m of MARKETING) expect(mktName(m.id).trim().length).toBeGreaterThan(0);
      for (const id of Object.keys(ACHIEVEMENTS)) {
        const msg = toastText({ k: 'toast_ach', p: { ach: id } });
        expect(msg.length).toBeGreaterThan(0);
        expect(msg).not.toMatch(/\{\w+\}/);
      }
    }
  });

  it('newsText renders world events, flavour and achievements without missing keys in both ru and en', () => {
    const S = newGame({ difficulty: 'normal', seed: 1, histRivals: true, name: 'TestCo', founder: 'Dev' });
    for (const lang of LANGS) {
      setLang(lang);
      for (const w of WORLD_EVENTS) {
        expect(newsText(S, { day: 1, k: 'world', p: { id: w.id } }).length).toBeGreaterThan(0);
      }
      for (let i = 0; i < FLAVOUR.ru.length; i++) {
        expect(newsText(S, { day: 1, k: 'flavour', p: { i } }).length).toBeGreaterThan(0);
      }
      for (const id of Object.keys(ACHIEVEMENTS)) {
        const s = newsText(S, { day: 1, k: 'fun_ach', p: { id } });
        expect(s.length, `${lang} fun_ach ${id}`).toBeGreaterThan(0);
        expect(s).not.toMatch(/\{\w+\}/);
      }
    }
  });
});
