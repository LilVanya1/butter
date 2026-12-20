import { memCapMHz } from '../../data/memory';
import { coreMinT, DESIGN_DAYS, DESIGN_GRACE, DESIGN_HALF_LIFE, L2_EXT_EFF, L2_ONDIE_NODE, SRAM_KB_COST, SW_CORES, WAFERS_PER_LINE_MONTH } from '../../data/economy';
import { coolerById } from '../../data/sockets';
import { TYPICAL_AREA } from '../../data/demand';
import { lineOpexNode } from '../economy/fab';
import { HEAT } from '../../data/economy';
import { archById, nodeById, pkgById, transById } from '../../data/lookup';
import type { DesignEval, DesignSpec } from '../../types/design';
import { clamp, logInterp } from '../math';
import { bestSegment, frontier, suggestPrice } from './price';
import { maxFreq, yieldAndCost } from './yield';
import { featErrors, memCores, memLag, techMods } from './features';

const KB_TRANSISTORS = 8192 * 6.5;
/** 0.0.4b: SRAM cell bitcell scaling stalls near ~80M Tr/mm² below 14 nm. */
export const SRAM_DENSITY_CAP = 80e6;

/** 0.0.2b: days to design a new core of `T` transistors on `node` starting at `yf` (see data/economy.ts DESIGN_DAYS). */
export function designDays(T: number, nodeDensity: number, yf: number, cores: number, extra: number): number {
  const typical = nodeDensity * logInterp(TYPICAL_AREA, yf);
  const cx = clamp(Math.pow(Math.max(T, 1000) / typical, 0.3), 0.45, 1.15);
  return Math.round(logInterp(DESIGN_DAYS, yf) * cx * (1 + 0.04 * Math.log2(Math.max(1, cores))) * (1 + extra));
}

export function evalDesign(spec: DesignSpec, yf: number, waferMM?: number, blocks?: Record<string,number>): DesignEval {
  const node = nodeById(spec.node);
  const trans = transById(spec.trans);
  const pkg = pkgById(spec.pkg);
  const errors: string[] = [];
  const warns: string[] = [];
  const cores = Math.max(1, spec.cores | 0);
  const area = clamp(spec.area, 2, pkg.maxArea);
  const mods = techMods(spec, node);
  const fmaxBase = maxFreq(node, trans);
  const fmax = fmaxBase * mods.fmult;
  const freq = Math.max(0.05, spec.freq);
  const r = freq / fmax;
  const arch = spec.arch || [];
  let archPow = 0;
  arch.forEach((id) => { const a = archById(id); if (a) archPow += a.pow || 0; });
  const smt = !!spec.smt && arch.indexOf('smt') >= 0;
  const legacy = !spec.feat;

  const T = area * node.density;
  // 0.0.2b: on a 3D package L3 sits on a stacked die (V-Cache) and does not eat logic area.
  const stackedL3 = !!pkg.stackL3;
  // 0.0.2b: before 180 nm L2 lives off-die (board / cartridge SRAM): no die area, 60% as effective, $ per KB.
  const l2Ext = !legacy && spec.l2 > 0 && node.idx < L2_ONDIE_NODE;
  const l2Eff = l2Ext ? spec.l2 * L2_EXT_EFF : spec.l2;
  const extCacheCost = l2Ext ? spec.l2 * cores * logInterp(SRAM_KB_COST, yf) : 0;
  const cacheKB = (spec.l1 + (l2Ext ? 0 : spec.l2)) * cores + (stackedL3 ? 0 : spec.l3);
  const cacheT = cacheKB * KB_TRANSISTORS;
  const effCacheT = cacheT * (node.density / Math.min(node.density, SRAM_DENSITY_CAP));
  if (effCacheT > 0.85 * T) errors.push('cacheTooBig');
  // 0.0.2b/0.0.4b: FPU ~10% of logic (486DX), integrated GPU ~25%, NPU tensor block ~12% of logic.
  const gpuT = spec.igpu ? 0.25 * T : 0;
  const npuT = spec.npu ? 0.12 * Math.max(0, T - effCacheT - gpuT) : 0;
  const fpuT = spec.fpu ? Math.max(40000, 0.1 * Math.max(0, T - effCacheT - gpuT - npuT)) : 0;
  const logicT = Math.max(1, T - effCacheT - gpuT - fpuT - npuT);
  const repT = logicT + cacheT + gpuT + fpuT + npuT;
  if(blocks) Object.assign(blocks,{CPU:logicT,SRAM:cacheT,FPU:fpuT,GPU:gpuT,NPU:npuT});
  const perCore = logicT / cores;
  if (perCore < 1500) errors.push('coreTooSmall');
  if (cores > pkg.maxCores) errors.push('tooManyCores');
  if (cores > 1 && arch.indexOf('mc') < 0) errors.push('needMulticore');
  featErrors(spec).forEach((e) => errors.push(e));

  const pc = Math.max(perCore, 300);
  let ipcBase = 0.12 * Math.pow(Math.min(pc, 3e6) / 2300, 0.12);
  if (pc > 3e6) ipcBase *= Math.pow(pc / 3e6, 0.12);
  let archMult = 1;
  // 0.0.2b/0.0.4b: RISC pipelines with a quarter of the transistors; clean 32-bit CISC slightly more compact than segmented CISC.
  const reqK = spec.isa === 'risc' ? 0.25 : spec.isa === 'cisc32' ? 0.85 : 1;
  arch.forEach((id) => { const a = archById(id); if (a && a.ipc) archMult *= Math.pow(1 + a.ipc, Math.pow(Math.min(1, pc / ((a.reqT || 1) * reqK)), 1.25)); });
  // 0.0.4b: distinguish microcoded 16-bit CISC (0.75) vs clean 32-bit CISC like 68000 (0.95) before pipelining.
  const isaMult = spec.isa === 'risc' ? 1.3 : (!legacy && arch.indexOf('bp') < 0 ? (spec.isa === 'cisc32' ? 0.95 : 0.75) : 1);
  const pipeMult = spec.pipe === 'deep' ? 0.72 : 1;
  const ipcCore = ipcBase * archMult * isaMult * pipeMult;
  const cacheBoost = 1 + 0.22 * (1 - Math.exp(-spec.l1 / 8)) + 0.18 * (1 - Math.exp(-l2Eff / 256)) + 0.14 * (1 - Math.exp(-spec.l3 / 4096));
  const ipc = ipcCore * cacheBoost;
  const memCap = memCapMHz(yf, spec.l1, l2Eff, spec.l3, mods.memUpto, mods.memMult);
  const memPenalty = freq > memCap ? 1 / (1 + 0.5 * (freq - memCap) / memCap) : 1;
  if (memPenalty < 0.75) warns.push('memWall');
  // 0.0.2b/0.0.4b: memory interface generations behind the market cost bandwidth; HBM cuts lag substantially.
  const lag = spec.hbm ? Math.max(0, memLag(spec, yf) - 1.5) : memLag(spec, yf);
  const imcK = mods.memMult > 1 ? 0.7 : 1;
  // Cores beyond what the memory generation feeds (DDR: 2, DDR3: 8, DDR5: 32; ×1.5 with an on-die controller)
  // add half as much, beyond twice that a quarter.
  // …and beyond what software of the era can use (SW_CORES; legacy specs keep the 0.0.1b rule).
  const fed = legacy ? memCores(spec) : Math.min(memCores(spec), logInterp(SW_CORES, yf));
  const effCores = cores <= fed ? cores : fed + 0.5 * (Math.min(cores, 2 * fed) - fed) + 0.25 * Math.max(0, cores - 2 * fed);
  const coreScale = effCores / (1 + 0.012 * (1 + 0.3 * lag * imcK) * (cores - 1));
  if (effCores < cores * 0.8) warns.push('memCores');
  const smtMult = smt ? 1.22 : 1;
  // 0.0.4b: chiplet cross-die interconnect latency (-7% IPC with small L3, -2% with >= 32 MB L3 or 3D V-Cache).
  const chipletPenalty = pkg.chiplet ? (cores > 1 ? ((pkg.stackL3 || spec.l3 >= 32768) ? 0.98 : 0.93) : 0.98) : 1;
  const pre = freq * ipc * memPenalty * coreScale * smtMult * chipletPenalty;
  const cf = 0.4 + 1.6 * Math.exp(-(spec.l1 / 32 + l2Eff / 512 + spec.l3 / 8192));
  const pr = pre / frontier(yf);
  const bwPenalty = lag > 0 ? 1 / (1 + 0.12 * lag * Math.pow(Math.min(2, pr), 0.7) * cf * imcK) : 1;
  if (bwPenalty < 0.9) warns.push('memOld');
  // T-28 (audit 058 #12): a core below the era's smallest complete CPU (4004 / 6502 class) needs several steps per op.
  const widthMult = Math.min(1, pc / coreMinT(yf));
  if (widthMult < 0.95 && perCore >= 1500) warns.push('coreNarrow');
  const perf = pre * bwPenalty * widthMult;

  // Narrow datapath switches less logic. SRAM, accelerator and I/O power stay unchanged.
  const activeLogic = spec.compact32 && !arch.includes('x64') ? logicT * 0.94 : logicT;
  const activeT = activeLogic + cacheT * 0.15 + fpuT * 0.6 + gpuT * 0.4 + npuT * 0.45;
  const dyn = activeT * freq * node.kPow * trans.pm;
  let vmult = 1;
  if (r > 0.85) vmult += 4 * Math.pow(r - 0.85, 2);
  if (r > 1) vmult += 3 * (r - 1);
  // 0.0.4b: chiplet I/O die & bridge static power (+18 W, easing to 10 W in late bridge era >= 2024).
  const iodPower = pkg.chiplet ? (yf >= 2024 ? 10 : 18) : 0;
  const ocMult = spec.ocUnlocked ? 1.12 : 1;
  let power = dyn * vmult * (1 + trans.leak) * (1 + archPow) * (smt ? 1.08 : 1) * mods.pmult * ocMult + iodPower;
  power = Math.max(power, 0.05);
  const cool = spec.cooling ? coolerById(spec.cooling) : null;
  const rthMult = cool ? cool.rthMult : 1;
  let temp = 25 + power * pkg.rth * rthMult;
  if (power > pkg.maxPow) { temp += (power - pkg.maxPow) * pkg.rth * rthMult * 0.5; warns.push('pkgPower'); }
  if (r > 1) warns.push('overclock');

  const yc = yieldAndCost({ node: spec.node, trans: spec.trans, pkg: spec.pkg, freq, area, fmult: mods.fmult, d0mult: mods.d0mult }, yf, waferMM);
  const hbmCost = spec.hbm ? Math.round(Math.max(12, 35 * Math.pow(0.92, Math.max(0, yf - 2015))) * 10) / 10 : 0;
  if (hbmCost > 0) {
    yc.pkgCost = (yc.pkgCost || 0) + hbmCost;
    yc.unitCost += hbmCost;
    yc.atp += hbmCost;
  }
  if (extCacheCost > 0) { yc.unitCost += extCacheCost; yc.atp += extCacheCost; }
  if (yc.yield < 0.4) warns.push('lowYield');
  if (temp >= HEAT.l1) warns.push(temp >= HEAT.l3 ? 'heat3' : temp >= HEAT.l2 ? 'heat2' : 'heat1');

  const cx = Math.log(Math.max(repT, 1000)) / Math.LN10;
  const tRef = node.density * 100;
  const designAge = Math.max(0.25, Math.pow(0.5, Math.max(0, yf - node.year - DESIGN_GRACE) / DESIGN_HALF_LIFE));
  const featCost = (spec.fpu ? 0.05 : 0) + (spec.igpu ? 0.25 : 0) + (spec.npu ? 0.12 : 0) + (spec.hbm ? 0.1 : 0) + (spec.pipe === 'deep' ? 0.1 : 0) + (spec.isa === 'cisc32' ? 0.15 : 0) + (spec.strictVal ? 0.08 : 0);
  const sizeScale = Math.max(node.nm < 22 ? 0.48 : 0.25, Math.pow(repT / cores / tRef, 0.45));
  const rdCost = designAge * node.designRef * sizeScale * (1 + 0.15 * Math.log2(cores)) * (1 + 0.03 * arch.length) * (1 + 0.05 * (spec.l3 > 0 ? 1 : 0) + 0.03 * (spec.l2 > 0 ? 1 : 0)) * (1 + featCost);
  const fabPerWafer = lineOpexNode(node, yf) / (WAFERS_PER_LINE_MONTH / 30);
  // 0.0.2b: realistic schedules (386 ≈ 3.5 years, Pentium ≈ 4); legacy specs keep the 0.0.1b formula.
  const rdDays = legacy
    ? Math.min(720, Math.round(170 + 48 * Math.max(0, cx - 3.3) + 4 * Math.sqrt(cores - 1) * 3 + 5 * arch.length))
    : designDays(repT, node.density, yf, cores, featCost * 0.4 + (spec.strictVal ? 0.15 : 0));

  return {
    transistors: repT, perf, ipc: ipc * memPenalty * smtMult * chipletPenalty * widthMult, power, temp,
    yield: yc.yield, unitCost: yc.unitCost, dpw: yc.dpw, waferCost: yc.waferCost, dieCost: yc.dieCost, atp: yc.atp, d0: yc.d0,
    waferPrice: yc.waferPrice, pkgCost: yc.pkgCost, testCost: yc.testCost, maskCost: yc.maskCost,
    goodPerWafer: yc.goodPerWafer,
    rdCost, rdDays, fmax, fabPerWafer, fullUnitCost: yc.unitCost + fabPerWafer / Math.max(0.01, yc.goodPerWafer), freqRatio: r, memPenalty,
    errors, warns, segment: bestSegment(perf, yf), suggestedPrice: suggestPrice(perf, yc.unitCost, yf),
    fmaxBase, memLag: lag, bwPenalty, isaMult, extCacheCost, l2Ext, chipletPenalty, iodPower, coolingCost: cool ? cool.cost : 0, hbmCost,
  };
}
