import { memCapMHz } from '../../data/memory';
import { DESIGN_GRACE, DESIGN_HALF_LIFE, WAFERS_PER_LINE_MONTH } from '../../data/economy';
import { lineOpexNode } from '../economy/fab';
import { HEAT } from '../../data/economy';
import { archById, nodeById, pkgById, transById } from '../../data/lookup';
import type { DesignEval, DesignSpec } from '../../types/design';
import { clamp } from '../math';
import { bestSegment, suggestPrice } from './price';
import { maxFreq, yieldAndCost } from './yield';

const KB_TRANSISTORS = 8192 * 6.5;

export function evalDesign(spec: DesignSpec, yf: number, waferMM?: number): DesignEval {
  const node = nodeById(spec.node);
  const trans = transById(spec.trans);
  const pkg = pkgById(spec.pkg);
  const errors: string[] = [];
  const warns: string[] = [];
  const cores = Math.max(1, spec.cores | 0);
  const area = clamp(spec.area, 2, pkg.maxArea);
  const fmax = maxFreq(node, trans);
  const freq = Math.max(0.05, spec.freq);
  const r = freq / fmax;
  const arch = spec.arch || [];
  let archPow = 0;
  arch.forEach((id) => { const a = archById(id); if (a) archPow += a.pow || 0; });
  const smt = !!spec.smt && arch.indexOf('smt') >= 0;

  const T = area * node.density;
  const cacheKB = (spec.l1 + spec.l2) * cores + spec.l3;
  const cacheT = cacheKB * KB_TRANSISTORS;
  if (cacheT > 0.85 * T) errors.push('cacheTooBig');
  const logicT = Math.max(1, T - cacheT);
  const perCore = logicT / cores;
  if (perCore < 1500) errors.push('coreTooSmall');
  if (cores > pkg.maxCores) errors.push('tooManyCores');
  if (cores > 1 && arch.indexOf('mc') < 0) errors.push('needMulticore');

  const pc = Math.max(perCore, 300);
  let ipcBase = 0.12 * Math.pow(Math.min(pc, 3e6) / 2300, 0.12);
  if (pc > 3e6) ipcBase *= Math.pow(pc / 3e6, 0.12);
  let archMult = 1;
  arch.forEach((id) => { const a = archById(id); if (a && a.ipc) archMult *= Math.pow(1 + a.ipc, Math.min(1, pc / (a.reqT || 1))); });
  const ipcCore = ipcBase * archMult;
  const cacheBoost = 1 + 0.22 * (1 - Math.exp(-spec.l1 / 8)) + 0.18 * (1 - Math.exp(-spec.l2 / 256)) + 0.14 * (1 - Math.exp(-spec.l3 / 4096));
  const ipc = ipcCore * cacheBoost;
  const memCap = memCapMHz(yf, spec.l1, spec.l2, spec.l3);
  const memPenalty = freq > memCap ? 1 / (1 + 0.5 * (freq - memCap) / memCap) : 1;
  if (memPenalty < 0.75) warns.push('memWall');
  const coreScale = cores / (1 + 0.012 * (cores - 1));
  const smtMult = smt ? 1.22 : 1;
  const perf = freq * ipc * memPenalty * coreScale * smtMult;

  const activeT = logicT + cacheT * 0.15;
  const dyn = activeT * freq * node.kPow * trans.pm;
  let vmult = 1;
  if (r > 0.85) vmult += 4 * Math.pow(r - 0.85, 2);
  if (r > 1) vmult += 3 * (r - 1);
  let power = dyn * vmult * (1 + trans.leak) * (1 + archPow) * (smt ? 1.08 : 1);
  power = Math.max(power, 0.05);
  let temp = 25 + power * pkg.rth;
  if (power > pkg.maxPow) { temp += (power - pkg.maxPow) * pkg.rth * 0.5; warns.push('pkgPower'); }
  if (r > 1) warns.push('overclock');

  const yc = yieldAndCost({ node: spec.node, trans: spec.trans, pkg: spec.pkg, freq, area }, yf, waferMM);
  if (yc.yield < 0.4) warns.push('lowYield');
  if (temp >= HEAT.l1) warns.push(temp >= HEAT.l3 ? 'heat3' : temp >= HEAT.l2 ? 'heat2' : 'heat1');

  const cx = Math.log(Math.max(T, 1000)) / Math.LN10;
  const tRef = node.density * 100;
  const designAge = Math.max(0.25, Math.pow(0.5, Math.max(0, yf - node.year - DESIGN_GRACE) / DESIGN_HALF_LIFE));
  const rdCost = designAge * node.designRef * Math.pow(T / cores / tRef, 0.45) * (1 + 0.15 * Math.log2(cores)) * (1 + 0.03 * arch.length) * (1 + 0.05 * (spec.l3 > 0 ? 1 : 0) + 0.03 * (spec.l2 > 0 ? 1 : 0));
  const fabPerWafer = lineOpexNode(node, yf) / (WAFERS_PER_LINE_MONTH / 30);
  const rdDays = Math.min(720, Math.round(170 + 48 * Math.max(0, cx - 3.3) + 4 * Math.sqrt(cores - 1) * 3 + 5 * arch.length));

  return {
    transistors: T, perf, ipc: ipc * memPenalty * smtMult, power, temp,
    yield: yc.yield, unitCost: yc.unitCost, dpw: yc.dpw, waferCost: yc.waferCost, dieCost: yc.dieCost, atp: yc.atp, d0: yc.d0,
    waferPrice: yc.waferPrice, pkgCost: yc.pkgCost, testCost: yc.testCost,
    goodPerWafer: yc.goodPerWafer,
    rdCost, rdDays, fmax, fabPerWafer, fullUnitCost: yc.unitCost + fabPerWafer / Math.max(0.01, yc.goodPerWafer), freqRatio: r, memPenalty,
    errors, warns, segment: bestSegment(perf, yf), suggestedPrice: suggestPrice(perf, yc.unitCost, yf),
  };
}
