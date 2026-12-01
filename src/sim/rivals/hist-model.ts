import { memCapMHz } from '../../data/memory';
import { ARCH } from '../../data/arch';
import type { HistChip } from '../../data/history/types';
import { HIST_CHIPS } from '../../data/history/chips';
import { HIST_MIPS_REF } from '../../data/history/mips';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { TRANSISTORS } from '../../data/transistors';
import { fromNominal } from '../format';
import { logInterp } from '../math';
import { maxFreq, yieldAndCost } from '../design/yield';

const KB_T = 8192 * 6.5;

export function nearestNode(nm: number) {
  let best = NODES[0];
  let bd = 1e9;
  NODES.forEach((n) => {
    const d = Math.abs(Math.log(n.nm / nm));
    if (d < bd - 1e-9) { bd = d; best = n; }
  });
  return best;
}

function histTech(c: HistChip) {
  const node = nearestNode(c.nm);
  let tr = TRANSISTORS[0];
  let pk: typeof PACKAGES[number] | undefined;
  TRANSISTORS.forEach((t) => { if (t.year <= c.y && t.minNode <= node.idx && !t.alt) tr = t; });
  const T = c.T || (c.die * node.density);
  const die = c.die || (T / node.density);
  const avail = PACKAGES.filter((p) => p.year <= c.y);
  if (c.flags.indexOf('c') >= 0) {
    const mcm = avail.filter((p) => p.chiplet)[0];
    if (mcm) pk = mcm;
  }
  if (!pk) pk = avail.filter((p) => !p.chiplet && p.maxArea >= die && p.maxPow >= c.tdp && p.maxCores >= c.cores).slice(-1)[0];
  if (!pk) pk = avail.filter((p) => !p.chiplet).slice(-1)[0];
  return { node, trans: tr, pkg: pk, T, die };
}

export function histModelPerf(c: HistChip): number {
  const tc = histTech(c);
  const cores = Math.max(1, c.cores);
  const l2c = c.l2 / cores;
  const cacheT = ((c.l1 + l2c) * cores + c.l3) * KB_T;
  const logicT = Math.max(1, tc.T - Math.min(cacheT, 0.85 * tc.T));
  const pc = Math.max(logicT / cores, 300);
  let ipcBase = 0.12 * Math.pow(Math.min(pc, 3e6) / 2300, 0.12);
  if (pc > 3e6) ipcBase *= Math.pow(pc / 3e6, 0.12);
  let mult = 1;
  ARCH.forEach((a) => { if ((a.ship ?? a.year) <= c.y && a.ipc) mult *= Math.pow(1 + a.ipc, Math.min(1, pc / (a.reqT || 1))); });
  const cacheBoost = 1 + 0.22 * (1 - Math.exp(-c.l1 / 8)) + 0.18 * (1 - Math.exp(-l2c / 256)) + 0.14 * (1 - Math.exp(-c.l3 / 4096));
  const memCap = memCapMHz(c.yf, c.l1, l2c, c.l3);
  const memPen = c.mhz > memCap ? 1 / (1 + 0.5 * (c.mhz - memCap) / memCap) : 1;
  const coreScale = cores / (1 + 0.012 * (cores - 1));
  const smt = c.thr > c.cores ? 1.22 : 1;
  return c.mhz * ipcBase * mult * cacheBoost * memPen * coreScale * smt;
}

function refPerf(c: HistChip): number {
  const r = HIST_MIPS_REF[c.name];
  if (r === undefined) return 0;
  return r < 50 ? r * c.mhz : r;
}

let CAL: [number, number][] | null = null;
export function histCalibration(): [number, number][] {
  if (CAL) return CAL;
  const pts: [number, number][] = [];
  HIST_CHIPS.forEach((c) => { const r = refPerf(c); if (r > 0) pts.push([c.yf, r / histModelPerf(c)]); });
  pts.sort((a, b) => a[0] - b[0]);
  CAL = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)][1];
    const b = p[1];
    const d = pts[Math.min(pts.length - 1, i + 1)][1];
    return [p[0], Math.pow(a * b * d, 1 / 3)];
  });
  return CAL;
}

function chipCal(c: HistChip): number {
  let best: number | null = null;
  let bd = 3.01;
  HIST_CHIPS.forEach((o) => {
    if (o.co !== c.co) return;
    const r = refPerf(o);
    if (!(r > 0)) return;
    const d = Math.abs(o.yf - c.yf);
    if (d < bd) { bd = d; best = r / histModelPerf(o); }
  });
  return best || logInterp(histCalibration(), c.yf);
}

export interface HistStat {
  node: ReturnType<typeof nearestNode>;
  trans: typeof TRANSISTORS[number];
  pkg: typeof PACKAGES[number];
  T: number;
  die: number;
  perf: number;
  model: number;
  ref: number;
  cal: number;
  power: number;
  temp: number;
  price2026: number;
}

const STATS: Record<number, HistStat> = {};

export function histStats(c: HistChip): HistStat {
  const cached = STATS[c.idx];
  if (cached) return cached;
  const tc = histTech(c);
  const model = histModelPerf(c);
  const ref = refPerf(c);
  const cal = chipCal(c);
  const perf = ref > 0 ? ref : model * cal;
  let temp = 25 + c.tdp * tc.pkg.rth;
  if (c.tdp > tc.pkg.maxPow) temp += (c.tdp - tc.pkg.maxPow) * tc.pkg.rth * 0.5;
  const st: HistStat = {
    node: tc.node, trans: tc.trans, pkg: tc.pkg, T: tc.T, die: tc.die, perf, model, ref, cal,
    power: c.tdp, temp: Math.min(temp, 84), price2026: fromNominal(c.price, c.yf),
  };
  STATS[c.idx] = st;
  return st;
}

export function histUnitCost(c: HistChip, yf: number): number {
  const st = histStats(c);
  const fmax = maxFreq(st.node, st.trans);
  return yieldAndCost({ node: st.node.id, trans: st.trans.id, pkg: st.pkg.id, freq: Math.min(c.mhz, 0.85 * fmax), area: st.die }, yf, st.node.wafer).unitCost;
}
