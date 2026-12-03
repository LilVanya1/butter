// Architecture rules: the engine runs in a Web Worker that has no UI language, so src/sim must never format text per
// language or import UI code. (Found: rival launch news were baked in Russian for English players.)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : []; });

describe('architecture', () => {
  const sim = files('src/sim');
  it('src/sim does not import i18n, React or UI modules', () => {
    const bad = sim.filter((f) => /from ['"][./]*(i18n|ui)\/|from ['"]react/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('src/sim has no Cyrillic outside comments and data tables', () => {
    const bad = sim.filter((f) => !f.includes('/data/')).flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f + ':' + (i + 1), l.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '')] as const))
      .filter(([, l]) => /[а-яё]/i.test(l) && !/^\s*\*/.test(l) && !/Ru\b|Ru:|nameEn/.test(l)).map(([w]) => w); // bilingual Ru/En pairs are fine
    expect(bad).toEqual([]);
  });
});
