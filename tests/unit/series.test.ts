import { describe, expect, it } from 'vitest';
import {
  TEMPLATE_PRESETS,
  defaultSpec,
  dispatch,
  isModelNameTaken,
  newGame,
  nextRev,
  nextSeriesModelName,
  previewTemplate,
  renderTemplate,
  replay,
  step,
  validateTemplate,
} from '../../src/sim';

describe('0.0.6b Phase 1: product hierarchy, naming templates, uniqueness, replay', () => {
  it('substitutes all presets, custom tokens, and validates template syntax', () => {
    const S = newGame({ difficulty: 'normal', seed: 10, histRivals: false, name: 'Sever', founder: 'Dev' });
    const l = dispatch(S, { t: 'lineup.create', name: 'Pro' }) as { ok: boolean; lineup: { id: number } };
    expect(l.ok).toBe(true);

    expect(TEMPLATE_PRESETS.map((p) => p.template)).toEqual([
      '{series}{n}',
      '{series}-{mhz}',
      '{series}/{mhz}',
      '{brand} {series} {n}00',
    ]);

    const c1 = renderTemplate('{series}{n}', { brand: 'Sever', line: '', series: '800', gen: 1, n: 8, freqMhz: 2, year: 1974, suffix: '' });
    expect(c1).toBe('8008');
    const c2 = renderTemplate('{series}-{mhz}', { brand: 'Sever', line: '', series: 'Sever 86', gen: 1, n: 1, freqMhz: 16, year: 1986, suffix: 'SX' });
    expect(c2).toBe('Sever 86SX-16');
    const c3 = renderTemplate('{series}/{mhz}', { brand: 'Sever', line: '', series: 'Sever 86', gen: 1, n: 1, freqMhz: 25, year: 1987, suffix: '' });
    expect(c3).toBe('Sever 86/25');
    const c4 = renderTemplate('{brand} {line} {series} {n}00 {ghz}G {suffix} ({year})', {
      brand: 'Sever', line: 'Pro', series: 'K', gen: 2, n: 3, freqMhz: 1400, year: 2005, suffix: 'X',
    });
    expect(c4).toBe('Sever Pro K 300 1.4G X (2005)');

    expect(validateTemplate('{series}-{mhz}').ok).toBe(true);
    expect(validateTemplate('').ok).toBe(false);
    expect(validateTemplate('{series}-{unknown}').ok).toBe(false);

    const prev = previewTemplate(S, { seriesName: 'Ultra', template: '{series}-{n}', nextN: 1, step: 2, lineId: l.lineup.id, year: 1985 });
    expect(prev.samples).toEqual(['Ultra-1', 'Ultra-3', 'Ultra-5']);
  });

  it('uses per-series numbering counter, enforces unique model names, and lets derivatives inherit parent series', () => {
    const S = newGame({ difficulty: 'easy', seed: 11, histRivals: false, name: 'NorthChip', founder: 'Dev' });
    S.company.cash = 500_000_000;
    const r = dispatch(S, { t: 'series.create', name: 'N80', template: '{series}{n}', startN: 1, step: 1 }) as { ok: boolean; series: { id: number } };
    expect(r.ok).toBe(true);

    const spec = { ...defaultSpec(S), seriesId: r.series.id, name: '' };
    const p1 = nextSeriesModelName(S, r.series as never, spec);
    expect(p1).toEqual({ name: 'N801', modelNo: 1 });
    const d1 = dispatch(S, { t: 'design', spec: { ...spec } });
    expect(d1.ok).toBe(true);
    expect(S.projects[0].name).toBe('N801');
    expect(S.series!.find((s) => s.id === r.series.id)!.nextN).toBe(2);

    // Second design with empty name uses series nextN=2, even before the first ships.
    const d2 = dispatch(S, { t: 'design', spec: { ...spec } });
    expect(d2.ok).toBe(true);
    expect(S.projects[1].name).toBe('N802');

    // Duplicate manual name + empty rev gets disambiguated automatically inside startDesign; UI detector spots collision.
    expect(isModelNameTaken(S, 'N801')).toBe(true);
    const dDup = dispatch(S, { t: 'design', spec: { ...defaultSpec(S), seriesId: r.series.id, name: 'N801' } }) as { ok: boolean; project: { name: string } };
    expect(dDup.ok).toBe(true);
    expect(dDup.project.name).not.toBe('N801');
    expect(isModelNameTaken(S, dDup.project.name)).toBe(true);

    // Same model name with a distinct revision ('B') is allowed cleanly as a separate stepping SKU.
    const dRev = dispatch(S, { t: 'design', spec: { ...defaultSpec(S), seriesId: r.series.id, name: 'N801', rev: nextRev(undefined) } }) as { ok: boolean; project: { name: string; rev?: string } };
    expect(dRev.ok).toBe(true);
    expect(dRev.project.name).toBe('N801');
    expect(dRev.project.rev).toBe('B');

    // Advance until projects ship, then launch a derivative without explicitly passing seriesId: inherits parent's series.
    while (S.projects.length && !S.gameOver) step(S, 10);
    const parent = S.products.find((x) => x.name === 'N801' && !x.rev)!;
    const deriv = dispatch(S, {
      t: 'design',
      spec: { ...parent.spec, base: parent.id, seriesId: undefined, name: '', variantSuffix: 'S', rev: undefined },
    }) as { ok: boolean; project: { seriesId?: number; name: string } };
    expect(deriv.ok).toBe(true);
    expect(deriv.project.seriesId).toBe(r.series.id);
    expect(deriv.project.name).toContain('S');
  });

  it('replays series, lineup, rename (with formerNames & retitling) and move commands bit-for-bit', () => {
    const S = newGame({ difficulty: 'normal', seed: 22, histRivals: false, name: 'Nord', founder: 'Dev' });
    S.company.cash = 500_000_000;
    step(S, 5);
    dispatch(S, { t: 'brand.rename', name: 'NordSemi' });
    dispatch(S, { t: 'lineup.create', name: 'CoreLine' });
    const ser = dispatch(S, { t: 'series.create', name: 'N86', lineId: S.lineups![0].id, template: '{series}-{mhz}', startN: 10, step: 2 }) as { series: { id: number } };
    dispatch(S, { t: 'design', spec: { ...defaultSpec(S), seriesId: ser.series.id, freq: 0.7, name: '' } });
    step(S, 400);
    const prod = S.products[0];
    dispatch(S, { t: 'series.rename', id: ser.series.id, name: 'Nord 86', retitleModels: true });
    expect(prod.formerNames?.length).toBeGreaterThan(0);
    dispatch(S, { t: 'product.rename', id: prod.id, name: 'Nord 86-MX' });
    const ser2 = dispatch(S, { t: 'series.create', name: 'N90', template: '{series}{n}', startN: 1, step: 1 }) as { series: { id: number } };
    dispatch(S, { t: 'product.moveSeries', id: prod.id, seriesId: ser2.series.id });
    dispatch(S, { t: 'series.archive', id: ser.series.id, archived: true });
    step(S, 20);

    const rep = replay(S.setup!, S.log!, S.day);
    expect(rep.brandName).toBe(S.brandName);
    expect(rep.series).toEqual(S.series);
    expect(rep.lineups).toEqual(S.lineups);
    expect(rep.products.map((p) => ({ id: p.id, name: p.name, seriesId: p.seriesId, formerNames: p.formerNames }))).toEqual(
      S.products.map((p) => ({ id: p.id, name: p.name, seriesId: p.seriesId, formerNames: p.formerNames })),
    );
  });
});
