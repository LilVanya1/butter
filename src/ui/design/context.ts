// Design tab: everything derived from the draft spec, shared by the form and the estimate.
import { archById, nodeById, pkgById, transById } from '../../data/lookup';
import { frontierChip, gameYf, maxFreq, nodeAllowsCache, optimalPrice, planDesign } from '../../sim';
import { MEMGENS } from '../../data/memgen';
import type { DesignSpec } from '../../types/design';
import type { Shell } from '../game/store';
import { ensure, syncDraftName } from './draft';
import { allocate, designSpeed, jobEta, yearFrac } from '../../sim';

export function designCtx(sh: Shell, bump: () => void) {
  const S = sh.S!;
  const d = ensure(sh, S);
  const node = nodeById(d.node);
  const tr = transById(d.trans);
  const pk = pkgById(d.pkg);
  const fmax = maxFreq(node, tr);
  const cache = nodeAllowsCache(d.node);
  const spec: DesignSpec = { ...d, smt: S.researched.arch.smt ? d.smt : false };
  const e = planDesign(S, spec);
  const arch = spec.arch || [];
  let am = 1;
  arch.forEach((id) => {
    am *= 1 + (archById(id)?.ipc || 0);
  });
  const yf = gameYf(S);
  const frChip = frontierChip(yf);
  const fr = frChip.mips;
  // 0.0.2b: a 3–4 year project is judged against the market at release, not today.
  const job = S.researching.findIndex(j => j.cat === 'node' && j.id === d.node);
  const eta = job < 0 ? 0 : jobEta(S, S.researching[job], allocate(S)[job]);
  const duration = Math.ceil(e.rdDays / designSpeed(S, 1, S.day));
  const release = Number.isFinite(eta) ? S.day + Math.max(duration, eta) : null;
  const relYf = yearFrac(release ?? S.day + duration);
  const relChip = frontierChip(relYf);
  const F = S.researched.feat || {};
  // newest first; a derivative starts from the parent's spec
  const parents = S.products.filter((p) => p.status !== 'recalled' && (p.status === 'sale' || p.id === d.base)).slice().sort((a, b) => b.launch - a.launch).slice(0, 12);
  const parent = d.base !== undefined ? parents.find((p) => p.id === d.base) : undefined;
  const mem = MEMGENS.find((m) => m.id === spec.mem);
  const sug = e.errors.length ? e.suggestedPrice : optimalPrice(S, { perf: e.perf, power: e.power, temp: e.temp, unitCost: e.unitCost, spec });
  const waitNode = !S.researched.node[d.node];
  const set = (patch: Partial<DesignSpec>) => {
    Object.assign(d, patch);
    if (patch.name !== undefined) sh.draftAutoName = false;
    else if (sh.draftAutoName) syncDraftName(sh, S, d);
    bump();
  };
  return { S, sh, bump, d, spec, e, node, tr, pk, fmax, cache, arch, am, yf, frChip, fr, relYf, relChip, F, parents, parent, mem, sug, waitNode, set, release, duration };
}

export type DesignCtx = ReturnType<typeof designCtx>;
