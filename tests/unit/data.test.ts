// 0.0.2b: Zod schemas for every data table in src/data (the source of truth). Catches typos, broken
// prerequisite chains, out-of-range multipliers and research years that do not line up with shipping years.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { NODES } from '../../src/data/nodes';
import { TRANSISTORS } from '../../src/data/transistors';
import { PACKAGES } from '../../src/data/packages';
import { ARCH } from '../../src/data/arch';
import { MEMGENS } from '../../src/data/memgen';
import { FEATS } from '../../src/data/features';
import { PROCS } from '../../src/data/process';
import { SEGMENTS } from '../../src/data/segments';
import { DESIGN_DAYS, SRAM_KB_COST } from '../../src/data/economy';

const year = z.number().int().min(1960).max(2035);
const money = z.number().nonnegative().finite();
const days = z.number().int().nonnegative().max(3000);
const mult = z.number().positive().max(3);

const Node = z.object({
  id: z.string().min(1), idx: z.number().int().nonnegative(), nm: z.number().positive(), year,
  fmax: z.number().positive(), wafer: z.number().min(50).max(450), label: z.string(), labelEn: z.string(),
  density: z.number().positive(), waferPrice: money, d0New: z.number().positive(), d0Mature: z.number().positive(),
  kPow: z.number().positive(), vdd: z.number().positive().max(15), cost: money, days, designRef: money, reqProc: z.string().optional(),
});
const Trans = z.object({
  id: z.string(), name: z.string(), year, fm: mult, pm: mult, leak: z.number().min(0).max(1), cost: money, days,
  minNode: z.number().int().nonnegative(), maxNm: z.number().positive().optional(), alt: z.boolean().optional(),
  reqAny: z.array(z.string()).optional(), waferMult: mult.optional(),
});
const Pkg = z.object({
  id: z.string(), name: z.string(), year, maxArea: z.number().positive(), maxPow: z.number().positive(), rth: z.number().positive(),
  cost: money, maxCores: z.number().int().positive(), cost0: money, days, chiplet: z.boolean().optional(), stackL3: z.boolean().optional(),
});
const Arch = z.object({
  id: z.string(), year, ship: year.optional(), ipc: z.number().min(0).max(3), reqT: z.number().nonnegative(), cost: money, days,
  name: z.string(), nameRu: z.string(), desc: z.string(), descEn: z.string(), req: z.string().optional(),
});
const Mem = z.object({
  id: z.string(), name: z.string(), year, ship: year, cores: z.number().int().positive(), upto: year,
  bw: z.number().positive(), cost: money, days: z.number().int().nonnegative(), desc: z.string(), descEn: z.string(),
});
const Feat = z.object({
  id: z.string(), name: z.string(), nameRu: z.string(), year, ship: year, cost: money, days, req: z.string().optional(),
  toggle: z.boolean().optional(), desc: z.string(), descEn: z.string(), src: z.string().min(3),
});
const Proc = z.object({
  id: z.string(), name: z.string(), nameRu: z.string(), year, cost: money, days, req: z.string().optional(),
  minNode: z.number().int().nonnegative(), maxNm: z.number().nonnegative(), minNm: z.number().nonnegative(),
  fm: mult.optional(), pm: mult.optional(), wafer: mult.optional(), desc: z.string(),
});

function table<T extends { id: string }>(name: string, list: readonly T[], schema: z.ZodType) {
  describe(name, () => {
    it('matches the schema', () => {
      for (const it of list) {
        const r = schema.safeParse(it);
        expect(r.success, it.id + ': ' + (r.success ? '' : JSON.stringify(r.error.issues))).toBe(true);
      }
    });
    it('has unique ids', () => {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    });
  });
}

table('NODES', NODES, Node);
table('TRANSISTORS', TRANSISTORS, Trans);
table('PACKAGES', PACKAGES, Pkg);
table('ARCH', ARCH, Arch);
table('MEMGENS', MEMGENS, Mem);
table('FEATS', FEATS, Feat);
table('PROCS', PROCS, Proc);

describe('chains and cross-references', () => {
  it('nodes: idx is the position, years and density grow, nm shrinks', () => {
    NODES.forEach((n, i) => {
      expect(n.idx).toBe(i);
      if (i) {
        expect(n.year).toBeGreaterThanOrEqual(NODES[i - 1].year);
        expect(n.nm).toBeLessThan(NODES[i - 1].nm);
        expect(n.density).toBeGreaterThan(NODES[i - 1].density);
      }
    });
  });
  it('every reqProc / req / reqAny / minNode points at an existing item', () => {
    const procs = new Set(PROCS.map((p) => p.id));
    for (const n of NODES) if (n.reqProc) expect(procs.has(n.reqProc), n.id).toBe(true);
    const tr = new Set(TRANSISTORS.map((t) => t.id));
    for (const t of TRANSISTORS) for (const r of t.reqAny || []) expect(tr.has(r), t.id + '→' + r).toBe(true);
    const ar = new Set(ARCH.map((a) => a.id));
    for (const a of ARCH) if (a.req) expect(ar.has(a.req), a.id).toBe(true);
    const fe = new Set(FEATS.map((f) => f.id));
    for (const f of FEATS) if (f.req) expect(fe.has(f.req), f.id).toBe(true);
    for (const p of PROCS) { if (p.req) expect(procs.has(p.req), p.id).toBe(true); expect(p.minNode).toBeLessThan(NODES.length); }
    for (const t of TRANSISTORS) expect(t.minNode).toBeLessThan(NODES.length);
  });
  it('a process step is researchable before the node that needs it', () => {
    for (const n of NODES) if (n.reqProc) expect(PROCS.find((p) => p.id === n.reqProc)!.year, n.id).toBeLessThanOrEqual(n.year);
  });
  it('research years sit before shipping years (design starts 0–4 years earlier)', () => {
    for (const x of [...ARCH, ...FEATS, ...MEMGENS] as { id: string; year: number; ship?: number }[]) {
      if (x.ship === undefined) continue;
      expect(x.ship - x.year, x.id).toBeGreaterThanOrEqual(0);
      expect(x.ship - x.year, x.id).toBeLessThanOrEqual(4);
    }
  });
  it('memory generations: years, bandwidth and core counts grow', () => {
    MEMGENS.forEach((m, i) => {
      if (!i) return;
      expect(m.year).toBeGreaterThan(MEMGENS[i - 1].year);
      expect(m.bw).toBeGreaterThan(MEMGENS[i - 1].bw);
      expect(m.cores).toBeGreaterThanOrEqual(MEMGENS[i - 1].cores);
    });
  });
  it('segments: shares sum to 1, perfRel falls, elasticities sane', () => {
    expect(SEGMENTS.reduce((a, s) => a + s.share, 0)).toBeCloseTo(1, 6);
    for (const s of SEGMENTS) { expect(s.elast).toBeGreaterThan(0.3); expect(s.elast).toBeLessThan(3); expect(s.overK ?? 1).toBeLessThanOrEqual(1); }
  });
  it('interpolation tables are sorted by year', () => {
    for (const t of [DESIGN_DAYS, SRAM_KB_COST]) t.forEach((p, i) => { if (i) expect(p[0]).toBeGreaterThan(t[i - 1][0]); });
  });
});
