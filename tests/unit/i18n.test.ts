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
import { ACHIEVEMENTS, GAGS, QUIRKS, SLOGANS, OC_COOL, OC_TAIL } from '../../src/data/fun';
import { INCIDENT_CHOICES } from '../../src/sim/fun';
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

  it('newsText and incident strings render without missing keys in both ru and en', () => {
    const S = newGame({ difficulty: 'normal', seed: 1, histRivals: true, name: 'TestCo', founder: 'Dev' });
    for (const lang of LANGS) {
      setLang(lang);
      for (const w of WORLD_EVENTS) {
        expect(newsText(S, { day: 1, k: 'world', p: { id: w.id } }).length).toBeGreaterThan(0);
      }
      for (let i = 0; i < FLAVOUR.ru.length; i++) {
        expect(newsText(S, { day: 1, k: 'flavour', p: { i } }).length).toBeGreaterThan(0);
      }
      for (let i = 0; i < GAGS.length; i++) expect(newsText(S, { day: 1, k: 'fun_gag', p: { i } }).length).toBeGreaterThan(0);
      for (let q = 0; q < QUIRKS.length; q++) {
        const s = newsText(S, { day: 1, k: 'fun_quirk', p: { q, n: 0 } });
        expect(s.length).toBeGreaterThan(0);
        expect(s).not.toContain('{n}');
      }
      for (let i = 0; i < SLOGANS.length; i++) {
        const s = newsText(S, { day: 1, k: 'fun_slogan', p: { i, c: 'TestCo' } });
        expect(s.length).toBeGreaterThan(0);
        expect(s).not.toContain('{c}');
      }
      for (let cool = 0; cool < OC_COOL.length; cool++) {
        for (let tail = 0; tail < OC_TAIL.length; tail++) {
          expect(newsText(S, { day: 1, k: 'fun_oc', p: { name: 'CPU-1', pct: 12, cool, tail } }).length).toBeGreaterThan(0);
        }
      }
      for (const [incId, choices] of Object.entries(INCIDENT_CHOICES)) {
        expect(t('inc_title_' + incId)).not.toBe('inc_title_' + incId);
        expect(t('nw_fun_inc_' + incId, { name: 'CPU-1', cost: '$1M' })).not.toMatch(/\{\w+\}/);
        for (const c of choices) {
          const label = t(`inc_${incId}_${c}`, { cost: '$1M' });
          expect(label).not.toBe(`inc_${incId}_${c}`);
          expect(label).not.toMatch(/\{\w+\}/);
        }
      }
    }
  });
});
