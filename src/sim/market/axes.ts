import { HEAT } from '../../data/economy';
import { segById } from '../../data/lookup';
import { coolerById } from '../../data/sockets';
import type { DesignEval, DesignSpec } from '../../types/design';
import type { SegmentId } from '../../types/ids';
import type { GameState } from '../../types/state';
import { frontier, segAnchor } from '../design/price';
import { clamp } from '../math';
import { pkgChassisFit, socketAppealMult, toolchainMult } from '../platform/actions';

export interface RadarAxes {
  labels: readonly ['perf', 'eff', 'value', 'platform', 'ecosystem', 'reliability'];
  chip: [number, number, number, number, number, number];
  target: [number, number, number, number, number, number];
  fitScore: number;
}

const PCT = (x: number) => Math.round(clamp(x, 5, 100));

/** Computes 6 normalized (0–100) axes for the chip vs the segment's ideal demand profile. */
export function chipRadarAxes(S: GameState, spec: DesignSpec, e: DesignEval, segId: SegmentId, yf: number): RadarAxes {
  const seg = segById(segId);
  const fr = frontier(yf);
  const segPerfRef = Math.max(0.01, fr * seg.perfRel);

  // 1. Performance & Blocks
  let blockBonus = 1;
  if (spec.igpu && (segId === 'laptop' || segId === 'mid' || segId === 'low' || segId === 'mobile')) blockBonus += 0.14;
  if (spec.hbm && yf >= 2015 && (segId === 'server' || segId === 'high')) blockBonus += 0.1;
  if (spec.npu && ((yf >= 2017 && segId === 'mobile') || (yf >= 2022 && segId === 'laptop') || (yf >= 2023 && segId === 'server'))) blockBonus += 0.08;
  if (yf >= 2005 && (spec.arch || []).includes('x64') && (segId === 'server' || segId === 'high' || segId === 'mid')) blockBonus += 0.08;
  if (spec.ocUnlocked && segId === 'high') blockBonus += 0.1;
  const perfAxis = PCT(75 * Math.pow(e.perf / segPerfRef, 0.55) * blockBonus);

  // 2. Energy Efficiency & Cooling (Perf/Watt + TDP headroom)
  const tdpRatio = seg.powHalf / Math.max(0.2, e.power);
  const pwrScore = tdpRatio >= 1 ? 75 + Math.min(25, (tdpRatio - 1) * 15) : 75 * Math.pow(tdpRatio, 0.9);
  const cool = coolerById(spec.cooling);
  const effAxis = PCT(yf < 1990 ? Math.max(55, pwrScore) : pwrScore * (cool.id === 'passive' && e.power <= 15 ? 1.08 : 1));

  // 3. Value / Total Platform Cost
  const anchor = Math.max(10, segAnchor(seg, yf));
  const sysPrice = e.suggestedPrice + cool.cost;
  const valueAxis = PCT(75 * Math.pow(anchor / Math.max(1, sysPrice), 0.75));

  // 4. Platform (Form-factor, Socket continuity, Chipset)
  const chassis = pkgChassisFit(spec.pkg, spec.cooling, segId);
  const sock = socketAppealMult(S, spec.socketId, segId);
  const platAxis = PCT(72 * chassis * sock);

  // 5. Software Ecosystem, ISA, SDK & Brand
  const tc = toolchainMult(S);
  const isRisc = spec.isa === 'risc';
  const isaFit = segId === 'mobile'
    ? (isRisc ? 1.2 : 0.78)
    : yf >= 1985 && yf < 2010 && (segId === 'mid' || segId === 'low' || segId === 'laptop')
      ? (isRisc ? 0.85 : 1.05)
      : 1;
  const mdf = S.platform?.coopMdf && (segId === 'mid' || segId === 'low' || segId === 'laptop') ? 1.08 : 1;
  const ecoAxis = PCT((60 + S.company.brand * 0.35) * tc * isaFit * mdf);

  // 6. Reliability, Validation & Security
  const thermalMargin = e.temp >= HEAT.l3 ? 0.55 : e.temp >= HEAT.l1 ? 0.8 : 1.05;
  const freshPenalty = Math.max(0.75, 1 - 0.06 * (e.fresh?.length || 0));
  const valBonus = spec.strictVal ? 1.12 : 1;
  const secBonus = yf >= 2005 && (spec.feat || []).includes('nx') ? 1.06 : 1;
  const relAxis = PCT(78 * thermalMargin * freshPenalty * valBonus * secBonus * (0.7 + 0.3 * e.yield));

  const targetBySeg: Record<SegmentId, [number, number, number, number, number, number]> = {
    high: [95, 55, 60, 75, 85, 80],
    mid: [75, 72, 82, 85, 85, 80],
    low: [52, 75, 95, 80, 75, 75],
    laptop: [72, 95, 78, 88, 82, 82],
    server: [92, 78, 65, 85, 88, 95],
    mobile: [62, 98, 88, 92, 85, 82],
    emb: [40, 88, 92, 75, 65, 92],
  };

  const chip: [number, number, number, number, number, number] = [perfAxis, effAxis, valueAxis, platAxis, ecoAxis, relAxis];
  const target = targetBySeg[segId];
  const sumW = target.reduce((a, b) => a + b, 0);
  const fitScore = Math.round(chip.reduce((acc, v, i) => acc + Math.min(v, target[i] * 1.1) * (target[i] / sumW), 0));

  return { labels: ['perf', 'eff', 'value', 'platform', 'ecosystem', 'reliability'], chip, target, fitScore };
}
