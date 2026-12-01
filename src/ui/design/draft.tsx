
import { nodeById, pkgById, transById } from '../../data/lookup';
import { nodeAvailable, defaultSpec, maxFreq, nodeAllowsCache, } from '../../sim';
import { dispatch } from '../game/engine';
import type { DesignSpec } from '../../types/design';
import type { GameState } from '../../types/state';
import { fail, pushToast, type Shell } from '../game/store';

export function launch(sh: Shell, S: GameState, d: DesignSpec, bump: () => void) {
  const r = dispatch(S, { t: 'design', spec: { ...d } });
  if (r.ok) {
    sh.draft = { ...d, name: '' };
    sh.tab = 'progress';
    pushToast(sh, '✓ ' + ((r.project as { name?: string } | undefined)?.name || ''), 'good');
  }
  fail(sh, r, bump);
}

export function ensure(sh: Shell, S: GameState) {
  let d = sh.draft;
  if (!d || !nodeAvailable(S, d.node) || !S.researched.trans[d.trans] || !S.researched.pkg[d.pkg]) {
    d = defaultSpec(S);
    sh.draft = d;
  }
  if (d.base !== undefined && !S.products.some((p) => p.id === d.base)) d.base = undefined;
  if (!d.name) d.name = 'NOVA-' + (S.stats.cpusDeveloped + S.projects.length + 1);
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
    <div className="grid md:grid-cols-[190px_1fr_140px] gap-2 items-center my-1.5">
      <span className="text-muted">{label}</span>
      <input type="range" min={min} max={max} step={1} value={value} onChange={(e) => onChange(+e.target.value)} />
      <span className="text-accent text-right text-xs font-mono">{out}</span>
    </div>
  );
}
