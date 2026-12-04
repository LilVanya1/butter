// 0.0.2b + 0.0.3b: Zod schemas for every data table in src/data (the source of truth). Catches typos, broken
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
import { SEGMENTS, PRICE_REF, segShare } from '../../src/data/segments';
import { BUS_GENS, COOLER_LIST } from '../../src/data/sockets';
import { DEMAND, CAPEX_WSPM } from '../../src/data/demand';
import { DESIGN_DAYS, SRAM_KB_COST } from '../../src/data/economy';
import { CPI } from '../../src/data/cpi';
import { DIFFICULTY } from '../../src/data/difficulty';
import { RIVALS } from '../../src/data/rivals';
import { MARKETING } from '../../src/data/marketing';
import { FRONTIER, FRONTIER_CHIPS, frontierChipAt } from '../../src/data/frontier';
import { FLAVOUR, LEGACY_WORLD_INDEX, WORLD_EVENTS, worldEventById } from '../../src/data/world';
import { HIST_COMPANIES } from '../../src/data/history/companies';
import { COST_PLUS_FEE_MAX, PRICE_REFS } from '../../src/data/contract-prices';
import { HIST_CHIPS, histChipsOf } from '../../src/data/history/chips';
import { X86_CLOSED, X86_EVENTS, X86_ROUTES } from '../../src/data/x86/events';
import { ACHIEVEMENTS } from '../../src/data/achievements';
import { END_YEAR, LOGO_SHAPES, START_YEAR } from '../../src/data/meta';
import { CONTRACT_CLIENTS, HIST_TENDERS } from '../../src/data/contracts';

const year = z.number().int().min(1960).max(2035);
const money = z.number().nonnegative().finite();
const days = z.number().int().nonnegative().max(3000);
const mult = z.number().positive().max(3);
const segId = z.enum(['high', 'mid', 'low', 'laptop', 'server', 'mobile', 'emb']);
const nonEmpty = z.string().min(1);

const Node = z.object({
  id: nonEmpty, idx: z.number().int().nonnegative(), nm: z.number().positive(), year,
  fmax: z.number().positive(), wafer: z.number().min(50).max(450), label: nonEmpty, labelEn: nonEmpty,
  density: z.number().positive(), waferPrice: money, d0New: z.number().positive(), d0Mature: z.number().positive(),
  kPow: z.number().positive(), vdd: z.number().positive().max(15), cost: money, days, designRef: money, reqProc: z.string().optional(),
});
const Trans = z.object({
  id: nonEmpty, name: nonEmpty, year, fm: mult, pm: mult, leak: z.number().min(0).max(1), cost: money, days,
  minNode: z.number().int().nonnegative(), maxNm: z.number().positive().optional(), alt: z.boolean().optional(),
  reqAny: z.array(z.string()).optional(), waferMult: mult.optional(),
});
const Pkg = z.object({
  id: nonEmpty, name: nonEmpty, year, maxArea: z.number().positive(), maxPow: z.number().positive(), rth: z.number().positive(),
  cost: money, maxCores: z.number().int().positive(), cost0: money, days, chiplet: z.boolean().optional(), stackL3: z.boolean().optional(),
});
const Arch = z.object({
  id: nonEmpty, year, ship: year.optional(), ipc: z.number().min(0).max(3), reqT: z.number().nonnegative(), cost: money, days,
  name: nonEmpty, nameRu: nonEmpty, desc: nonEmpty, descEn: nonEmpty, req: z.string().optional(),
});
const Mem = z.object({
  id: nonEmpty, name: nonEmpty, year, ship: year, cores: z.number().int().positive(), upto: year,
  bw: z.number().positive(), cost: money, days: z.number().int().nonnegative(), desc: nonEmpty, descEn: nonEmpty,
});
const Feat = z.object({
  id: nonEmpty, name: nonEmpty, nameRu: nonEmpty, year, ship: year, cost: money, days, req: z.string().optional(),
  toggle: z.boolean().optional(), desc: nonEmpty, descEn: nonEmpty, src: z.string().min(3),
});
const Proc = z.object({
  id: nonEmpty, name: nonEmpty, nameRu: nonEmpty, year, cost: money, days, req: z.string().optional(),
  minNode: z.number().int().nonnegative(), maxNm: z.number().nonnegative(), minNm: z.number().nonnegative(),
  fm: mult.optional(), pm: mult.optional(), wafer: mult.optional(), desc: nonEmpty,
});
const HistCo = z.object({
  id: nonEmpty, name: nonEmpty, full: nonEmpty, ref: nonEmpty, color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logo: z.object({ shape: z.enum(LOGO_SHAPES), h: z.number().min(0).max(360), s: z.number().min(0).max(100), l: z.number().min(0).max(100) }),
  enter: z.number().min(START_YEAR).max(2035), exit: z.number().min(START_YEAR),
  focus: segId, style: z.enum(['perf', 'balanced', 'value']), cash: z.number().positive(), brand: z.number().min(0).max(100),
  capShare: z.number().positive().max(1), backed: z.boolean().optional(), x86: z.number().positive().optional(), emb: z.number().positive().optional(),
  eco: z.array(z.tuple([z.number().min(START_YEAR), z.number().positive()])).optional(),
  why: z.string().optional(), by: z.string().optional(), next: z.string().optional(),
});
const HistChip = z.object({
  idx: z.number().int().nonnegative(), co: nonEmpty, y: year, m: z.number().int().min(1).max(12), yf: z.number().min(1960).max(2035),
  name: nonEmpty, ref: nonEmpty, nm: z.number().positive(), T: z.number().nonnegative(), die: z.number().nonnegative(),
  mhz: z.number().positive(), cores: z.number().int().positive(), thr: z.number().int().positive(),
  l1: z.number().nonnegative(), l2: z.number().nonnegative(), l3: z.number().nonnegative(),
  tdp: z.number().positive(), price: z.number().positive(), seg: segId, flags: z.string(), src: nonEmpty,
});
const WorldEv = z.object({
  id: nonEmpty, y: z.number().int().min(START_YEAR).max(END_YEAR), m: z.number().int().min(1).max(12),
  days: z.number().int().nonnegative(), mult: z.partialRecord(z.enum(['all', 'high', 'mid', 'low', 'emb']), z.number().positive()),
  ru: nonEmpty, en: nonEmpty, x86Replaces: z.boolean().optional(), src: nonEmpty,
});
const X86Ev = z.object({
  id: nonEmpty, y: z.number().int().min(START_YEAR).max(X86_CLOSED), m: z.number().int().min(1).max(12),
  d: z.number().int().min(1).max(31).optional(), lvl: z.number().positive(),
  dem: z.partialRecord(segId, z.number().positive()).optional(), days: z.number().int().positive().optional(),
  replaces: z.number().int().optional(), joins: z.string().optional(),
});
const X86Rt = z.object({
  id: z.enum(['second', 'clone', 'buy']), from: z.number().min(START_YEAR), to: z.number().max(X86_CLOSED),
  fee: money, royalty: z.number().min(0).max(1), share: z.number().positive().max(1),
  needs: z.string().optional(), legalM: money.optional(),
});
const RivalSchema = z.object({
  id: nonEmpty, name: nonEmpty, color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  focus: segId, style: z.enum(['perf', 'balanced', 'value']),
  lag: z.number().positive(), cash: z.number().positive(), brand: z.number().min(0).max(100), prefix: z.string(),
});
const MarketingSchema = z.object({
  id: nonEmpty, year, cost: z.number().positive(), days: z.number().int().positive(),
  boost: z.number().positive(), brand: z.number().positive(), name: nonEmpty, nameRu: nonEmpty,
});
const DiffSchema = z.object({
  cash: z.number().positive(), lines: z.number().int().positive(), demand: z.number().positive(),
  rival: z.number().positive(), rate: z.number().positive(), brand: z.number().positive(), loanBase: z.number().positive(),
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
table('HIST_COMPANIES', HIST_COMPANIES, HistCo);
table('WORLD_EVENTS', WORLD_EVENTS, WorldEv);
table('X86_EVENTS', X86_EVENTS, X86Ev);
table('X86_ROUTES', X86_ROUTES, X86Rt);
table('RIVALS', RIVALS, RivalSchema);
table('MARKETING', MARKETING, MarketingSchema);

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
  it('segments: shares sum to 1, elasticities sane', () => {
    expect(SEGMENTS.reduce((a, s) => a + s.share, 0)).toBeCloseTo(1, 6);
    for (const yf of [1971, 1985, 1992, 1998, 2008, 2024]) {
      expect(SEGMENTS.reduce((a, s) => a + segShare(s.id, yf), 0)).toBeCloseTo(1, 6);
    }
    for (const s of SEGMENTS) { expect(s.elast).toBeGreaterThan(0.3); expect(s.elast).toBeLessThan(3); expect(s.overK ?? 1).toBeLessThanOrEqual(1); }
    expect(COOLER_LIST.length).toBe(3);
    expect(BUS_GENS.length).toBe(4);
  });
  it('interpolation tables are strictly sorted by year and positive', () => {
    for (const t of [DESIGN_DAYS, SRAM_KB_COST, CPI, DEMAND, CAPEX_WSPM, PRICE_REF]) {
      t.forEach((p, i) => {
        expect(p[1]).toBeGreaterThan(0);
        if (i) expect(p[0]).toBeGreaterThan(t[i - 1][0]);
      });
    }
  });
  it('historical companies and chips validate and link cleanly', () => {
    const cos = new Set(HIST_COMPANIES.map((c) => c.id));
    for (const c of HIST_COMPANIES) {
      expect(c.enter, c.id).toBeLessThanOrEqual(c.exit);
      if (c.by) expect(cos.has(c.by), c.id + '→' + c.by).toBe(true);
      c.eco?.forEach((p, i) => { if (i) expect(p[0], c.id).toBeGreaterThan(c.eco![i - 1][0]); });
    }
    HIST_CHIPS.forEach((ch, idx) => {
      const r = HistChip.safeParse(ch);
      expect(r.success, ch.name + ': ' + (r.success ? '' : JSON.stringify(r.error.issues))).toBe(true);
      expect(ch.T > 0 || ch.die > 0, ch.name).toBe(true);
      expect(ch.idx).toBe(idx);
      expect(cos.has(ch.co), ch.name).toBe(true);
      expect(ch.thr, ch.name).toBeGreaterThanOrEqual(ch.cores);
      expect(ch.yf, ch.name).toBeCloseTo(ch.y + (ch.m - 1) / 12, 6);
    });
    for (const c of HIST_COMPANIES) {
      const line = histChipsOf(c.id);
      line.forEach((ch, i) => { if (i) expect(ch.yf, `${c.id}:${ch.name}`).toBeGreaterThanOrEqual(line[i - 1].yf); });
    }
  });
  it('frontier, world events, x86, difficulty and achievement tables are valid', () => {
    FRONTIER_CHIPS.forEach((c, i) => {
      expect(c.mips).toBeGreaterThan(0);
      expect(FRONTIER[i][0]).toBe(c.yf);
      expect(FRONTIER[i][1]).toBe(c.mips);
      if (i) {
        expect(c.yf).toBeGreaterThan(FRONTIER_CHIPS[i - 1].yf);
        expect(c.mips).toBeGreaterThan(FRONTIER_CHIPS[i - 1].mips);
      }
      expect(frontierChipAt(c.yf).mips).toBe(c.mips);
    });
    for (const id of LEGACY_WORLD_INDEX) expect(worldEventById(id)?.id).toBe(id);
    expect(FLAVOUR.ru.length).toBe(FLAVOUR.en.length);
    expect(FLAVOUR.ru.every((s) => s.length > 0) && FLAVOUR.en.every((s) => s.length > 0)).toBe(true);

    const xev = new Set(X86_EVENTS.map((e) => e.id));
    for (const e of X86_EVENTS) if (e.joins) expect(HIST_COMPANIES.some((c) => c.id === e.joins)).toBe(true);
    for (const r of X86_ROUTES) {
      expect(r.from).toBeLessThan(r.to);
      if (r.needs) expect(xev.has(r.needs)).toBe(true);
    }

    for (const k of ['easy', 'normal', 'hard'] as const) expect(DiffSchema.safeParse(DIFFICULTY[k]).success).toBe(true);
    expect(DIFFICULTY.easy.cash).toBeGreaterThan(DIFFICULTY.normal.cash);
    expect(DIFFICULTY.normal.cash).toBeGreaterThan(DIFFICULTY.hard.cash);
    expect(DIFFICULTY.easy.rate).toBeLessThan(DIFFICULTY.normal.rate);
    expect(DIFFICULTY.normal.rate).toBeLessThan(DIFFICULTY.hard.rate);

    for (const [id, row] of Object.entries(ACHIEVEMENTS)) {
      expect(row.every((s) => s.length > 0), id).toBe(true);
    }
    expect(ACHIEVEMENTS.nice).toBeUndefined();
    expect(ACHIEVEMENTS.k640).toBeUndefined();
    expect(ACHIEVEMENTS.bar).toBeUndefined();
    expect(Object.keys(ACHIEVEMENTS).length).toBeGreaterThanOrEqual(10);

    const HistTenderSchema = z.object({
      id: nonEmpty,
      clientId: nonEmpty,
      kind: z.enum(['exclusive', 'fixed', 'cost_plus', 'semi_custom', 'second_source']),
      yearOpen: z.number().min(START_YEAR).max(END_YEAR),
      windowDays: z.number().int().positive(),
      devDays: z.number().int().positive(),
      durationDays: z.number().int().positive(),
      unitsTotal: z.number().positive(),
      req: z.object({
        minPerf: z.number().positive(),
        maxPower: z.number().positive(),
        maxTemp: z.number().positive(),
        pkgClass: z.enum(['compact', 'desktop', 'server', 'any']).optional(),
        needFpu: z.boolean().optional(),
        needIgpu: z.boolean().optional(),
        minCores: z.number().int().positive().optional(),
      }),
      costPlusMargin: z.number().positive().max(COST_PLUS_FEE_MAX).optional(),
      maxNreShare: z.number().min(0).max(0.75),
      secondSourceRival: nonEmpty.optional(),
      titleRu: nonEmpty,
      titleEn: nonEmpty,
      descRu: nonEmpty,
      descEn: nonEmpty,
    });
    expect(new Set(HIST_TENDERS.map((h) => h.id)).size).toBe(HIST_TENDERS.length);
    for (const h of HIST_TENDERS) {
      expect(HistTenderSchema.safeParse(h).success, h.id).toBe(true);
      expect(CONTRACT_CLIENTS[h.clientId], h.id).toBeDefined();
      if (h.secondSourceRival) expect(HIST_COMPANIES.some((c) => c.id === h.secondSourceRival), h.id).toBe(true);
      // every historical tender carries a sourced reference price (REALISM.md §14)
      const ref = PRICE_REFS[h.id];
      expect(ref, h.id).toBeDefined();
      expect(ref.usd > 0 && ref.year >= 1965 && ref.year <= END_YEAR && ref.src.length > 8, h.id).toBe(true);
      if (ref.down !== undefined) expect(ref.down >= 0 && ref.down <= 0.5, h.id).toBe(true);
      expect(['pc', 'console', 'gov', 'auto', 'cloud', 'consumer', 'net', 'hpc']).toContain(CONTRACT_CLIENTS[h.clientId].sector);
    }
    expect(HIST_TENDERS.length).toBeGreaterThanOrEqual(50);
    for (const id of Object.keys(PRICE_REFS)) expect(HIST_TENDERS.some((h) => h.id === id), id).toBe(true);
  });
});
