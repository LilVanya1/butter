
import { nodeById, pkgById, transById } from '../../data/lookup';
import {
  maxFreq, nextSeriesModelName, nodeAllowsCache, nodeAvailable, seriesById, smartDraft, suggestAutoModelName,
} from '../../sim';
import { dispatch } from '../game/engine';
import type { DesignSpec } from '../../types/design';
import type { GameState } from '../../types/state';
import { fail, pushToast, type Shell } from '../game/store';

export function syncDraftName(sh: Shell, S: GameState, d: DesignSpec, force = false): void {
  if (!force && !sh.draftAutoName) return;
  const ser = seriesById(S, d.seriesId);
  if (ser && !ser.system) d.name = nextSeriesModelName(S, ser, d).name;
  else d.name = suggestAutoModelName(S, d);
}

export function launch(sh: Shell, S: GameState, d: DesignSpec, bump: () => void) {
  const r = dispatch(S, { t: 'design', spec: { ...d } });
  if (r.ok) {
    sh.draft = { ...d, name: '', rev: undefined, variantSuffix: undefined };
    sh.draftAutoName = true;
    sh.tab = 'progress';
    pushToast(sh, '✓ ' + ((r.project as { name?: string } | undefined)?.name || ''), 'good');
  }
  fail(sh, r, bump);
}

export function ensure(sh: Shell, S: GameState) {
  let d = sh.draft;
  if (!d || !nodeAvailable(S, d.node) || !S.researched.trans[d.trans] || !S.researched.pkg[d.pkg]) {
    // T-28 (audit 058 #6): the starting draft is tuned to the era (area, cache, cores, release-day frontier).
    const keepSeries = d?.seriesId;
    d = smartDraft(S).spec;
    if (keepSeries !== undefined) {
      const ser = seriesById(S, keepSeries);
      if (ser && !ser.archived && !ser.system) {
        d.seriesId = ser.id;
        d.brand = ser.name;
      }
    }
    sh.draft = d;
    sh.draftAutoName = true;
  }
  if (d.base !== undefined && !S.products.some((p) => p.id === d.base)) d.base = undefined;
  if (d.seriesId !== undefined) {
    const ser = seriesById(S, d.seriesId);
    if (!ser || ser.system || ser.archived) {
      d.seriesId = undefined;
      d.brand = '';
      syncDraftName(sh, S, d);
    }
  }
  if (!d.name) {
    sh.draftAutoName = true;
    syncDraftName(sh, S, d, true);
  }
  return d;
}

export function retune(d: DesignSpec, key: 'node' | 'trans' | 'pkg', val: string) {
  const ratio = d.freq / maxFreq(nodeById(d.node), transById(d.trans));
  d[key] = val;
  const nn = nodeById(d.node);
  const pk = pkgById(d.pkg);
  d.freq = +(maxFreq(nn, transById(d.trans)) * Math.min(ratio, 1)).toPrecision(3);
  d.area = Math.min(d.area, pk.maxArea);
  d.cores = Math.min(d.cores, pk.maxCores);
  const c = nodeAllowsCache(d.node);
  if (!c.l3) d.l3 = 0;
}

export function nearest(arr: readonly number[], v: number) {
  let b = 0;
  arr.forEach((x, i) => {
    if (Math.abs(x - v) < Math.abs(arr[b] - v)) b = i;
  });
  return b;
}

export function Slide({
  label,
  min,
  max,
  value,
  out,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  out: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="grid grid-cols-[150px_1fr_96px] gap-3 items-center my-1">
      <span className="text-ink2 text-[12px] leading-tight break-words" data-tip={label}>{label}</span>
      <input type="range" aria-label={label} className="accent-[#22c3a6]" min={min} max={max} step={1} value={value} onChange={(e) => onChange(+e.target.value)} />
      <span className="text-accent text-right text-[12px] num">{out}</span>
    </div>
  );
}
