import { D0_TAU, SCRIBE_MM, TEST_SHARE, WAFER_COST_SHARE } from '../../data/economy';
import { nodeById, pkgById, transById } from '../../data/lookup';
import type { PackageTech, ProcessNode } from '../../data/types';
import type { YieldCost } from '../../types/design';
import { clamp } from '../math';
import { PIONEER_D0 } from '../../data/research';

export function defectDensity(node: ProcessNode, yf: number): number {
  const age = Math.max(0, yf - node.year);
  return node.d0Mature + (node.d0New - node.d0Mature) * Math.exp(-age / D0_TAU);
}

export function waferPrice(node: ProcessNode, yf: number): number {
  const age = Math.max(0, yf - node.year);
  return node.waferPrice * (0.65 + 0.35 * Math.exp(-age / 4));
}

export function waferCost(node: ProcessNode, yf: number): number {
  return waferPrice(node, yf) * WAFER_COST_SHARE;
}

export function edgeExclusion(waferMM: number): number {
  return waferMM <= 100 ? 2 : 3;
}

export function diesPerWafer(waferMM: number, areaMM2: number): number {
  const d = waferMM - 2 * edgeExclusion(waferMM);
  const side = Math.sqrt(areaMM2) + SCRIBE_MM;
  const A = side * side;
  const n = Math.PI * Math.pow(d / 2, 2) / A - Math.PI * d / Math.sqrt(2 * A);
  return Math.max(1, Math.floor(n));
}

export function murphyYield(areaMM2: number, d0: number): number {
  const ad = areaMM2 / 100 * d0;
  if (ad < 1e-6) return 1;
  const q = (1 - Math.exp(-ad)) / ad;
  return q * q;
}

export function packageCost(pkg: PackageTech, yf: number): number {
  const age = Math.max(0, yf - pkg.year);
  return pkg.cost * (0.4 + 0.6 * Math.exp(-age / 10));
}

export function maxFreq(node: ProcessNode, trans: { fm: number; maxNm?: number }): number {
  // BiCMOS: выигрыш биполярных транзисторов пропадает при питании < 3.3 В (≤ 250 нм) — Intel отказалась от него на 0.25 мкм.
  const fm = trans.maxNm && node.nm < trans.maxNm ? 1.05 : trans.fm;
  return node.fmax * fm;
}

/** 0.0.4b amortized EUV / multi-patterning mask & verification NRE surcharge below 22 nm (stops small-die cost collapse). */
export function nodeMaskCost(node: ProcessNode, yf: number): number {
  if (node.nm >= 22) return 0;
  const age = Math.max(0, yf - node.year);
  return Math.round(3 * Math.pow(22 / node.nm, 0.7) * (0.7 + 0.3 * Math.exp(-age / 5)) * 10) / 10;
}

export function yieldAndCost(
  spec: { node: string; trans: string; pkg: string; freq: number; area: number; fmult?: number; d0mult?: number },
  yf: number,
  waferMM?: number,
): YieldCost {
  const node = nodeById(spec.node);
  const trans = transById(spec.trans);
  const pkg = pkgById(spec.pkg);
  // 0.0.2b: fmult — clock headroom from copper/low-k/RISC/deep pipeline; d0mult — EUV; trans.waferMult — SOI wafers.
  const r = spec.freq / (maxFreq(node, trans) * (spec.fmult || 1));
  // 0.0.3b: a process run before its historical year is a pioneer line — far more defects until the industry catches up.
  const pioneer = yf < node.year ? 1 + PIONEER_D0 * (node.year - yf) : 1;
  const d0 = defectDensity(node, yf) * (spec.d0mult || 1) * pioneer;
  const chiplets = pkg.chiplet ? 4 : 1;
  const effArea = clamp(Number.isFinite(spec.area) ? spec.area : 12, 2, pkg.maxArea) / chiplets; // same clamp as evalDesign
  let y = murphyYield(effArea, d0);
  if (r > 0.9) y *= Math.max(0.2, 1 - 0.105 * (Math.min(r, 1) - 0.9) * 10);
  if (r > 1) y *= Math.exp(-(r - 1) * 3.2);
  y = clamp(y, 0.01, 0.99);
  const wmm = waferMM || node.wafer;
  const dies = diesPerWafer(wmm, effArea);
  const dpw = Math.max(1, Math.floor(dies / chiplets));
  const wm = trans.waferMult || 1;
  const wc = waferCost(node, yf) * wm;
  const die = wc / (dpw * y);
  const pkgC = packageCost(pkg, yf);
  const testC = TEST_SHARE * die + (pkg.chiplet ? 0.1 * die : 0);
  const maskC = nodeMaskCost(node, yf);
  const atp = pkgC + testC + maskC;
  return {
    yield: y, dpw, waferCost: wc, dieCost: die, atp, unitCost: die + atp, goodPerWafer: dpw * y, d0,
    waferPrice: waferPrice(node, yf) * wm, pkgCost: pkgC, testCost: testC, maskCost: maskC,
  };
}
