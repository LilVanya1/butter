import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STR } from '../../src/i18n/dict';
import { GLOSSARY } from '../../src/i18n/glossary';

const REQUIRED_IDS = [
  'mark', 'lineup', 'series', 'model', 'derivative', 'revision', 'grade', 'node', 'package', 'frontier',
] as const;

const uiFiles = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? uiFiles(p) : (p.endsWith('.ts') || p.endsWith('.tsx')) ? [p] : [];
  });

describe('0.0.6b terminology glossary and shared formatters', () => {
  it('defines all 10 core RU/EN glossary terms with non-empty definitions', () => {
    const ids = GLOSSARY.map((g) => g.id);
    for (const req of REQUIRED_IDS) expect(ids).toContain(req);
    expect(new Set(ids).size).toBe(GLOSSARY.length);
    for (const entry of GLOSSARY) {
      expect(entry.ru.trim().length, entry.id).toBeGreaterThan(0);
      expect(entry.en.trim().length, entry.id).toBeGreaterThan(0);
      expect(entry.defRu.trim().length, `${entry.id} defRu`).toBeGreaterThan(10);
      expect(entry.defEn.trim().length, `${entry.id} defEn`).toBeGreaterThan(10);
    }
  });

  it('keeps canonical terms consistent across STR and avoids drifted synonyms', () => {
    const entries = Object.entries(STR) as [string, readonly [string, string]][];
    const ruDrifts: string[] = [];
    const enDrifts: string[] = [];
    for (const [k, [ru, en]] of entries) {
      if (/передового\s+уровня|передового\s+чипа|рекорд\s+скорости\s+года/i.test(ru)) ruDrifts.push(`${k}: ${ru}`);
      if (/behind the leader\b|leading chip on that date/i.test(en)) enDrifts.push(`${k}: ${en}`);
    }
    expect(ruDrifts).toEqual([]);
    expect(enDrifts).toEqual([]);
  });

  it('UI modules use shared formatters rather than inline locale or GHz/MHz formatters', () => {
    const files = uiFiles('src/ui');
    const badLocale: string[] = [];
    const badClock: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      if (/\.toLocaleString\(/.test(text)) badLocale.push(f);
      if (/\?\s*[^:\n]*['"]\s*(?:GHz|ГГц)['"]/.test(text)) badClock.push(f);
    }
    expect(badLocale).toEqual([]);
    expect(badClock).toEqual([]);
  });
});
