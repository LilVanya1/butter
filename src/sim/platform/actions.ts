import { busGenAt, busLabel, coolerById } from '../../data/sockets';
import { MEMGENS } from '../../data/memgen';
import { PRICE_REF } from '../../data/segments';
import type { CoolingId, PlatformState, SocketDef } from '../../types/platform';
import type { SegmentId } from '../../types/ids';
import type { GameState, Product } from '../../types/state';
import { gameYf } from '../calendar';
import { labRef } from '../economy/books';
import { spend } from '../economy/spend';
import { fmtMoney } from '../format';
import { clamp, logInterp } from '../math';
import { news } from '../tick/news';

export function initPlatform(S: GameState): PlatformState {
  if (!S.platform) {
    const s1: SocketDef = {
      id: 1,
      name: 'Socket 1',
      createdDay: 0,
      maxMemIdx: 99,
      maxTdp: 1000,
      bus: busGenAt(gameYf(S)),
      hasChipset: false,
      prodCount: 0,
    };
    S.platform = {
      sockets: [s1],
      defaultSocketId: 1,
      sdkBudget: 0,
      sdkLevel: 0.4,
      coopMdf: false,
      patchedIds: [],
      secWaveFired: false,
      nextSocketId: 2,
    };
  }
  return S.platform;
}

export function socketById(S: GameState, id?: number): SocketDef {
  const pf = initPlatform(S);
  return pf.sockets.find((s) => s.id === (id || pf.defaultSocketId)) || pf.sockets[0];
}

export function chipsetCost(yf: number): number {
  return Math.round(logInterp(PRICE_REF, yf) * 6000);
}

export function createSocket(S: GameState, name?: string): { ok: boolean; socket?: SocketDef } {
  const pf = initPlatform(S);
  const yf = gameYf(S);
  let memIdx = 0;
  MEMGENS.forEach((m, i) => { if (S.researched.mem[m.id]) memIdx = i; });
  const sid = pf.nextSocketId || (pf.sockets.length + 1);
  pf.nextSocketId = sid + 1;
  const sock: SocketDef = {
    id: sid,
    name: (name || '').trim() || `Socket ${sid}`,
    createdDay: S.day,
    maxMemIdx: Math.max(2, memIdx + 1),
    maxTdp: yf < 1995 ? 65 : yf < 2008 ? 160 : 450,
    bus: busGenAt(yf),
    hasChipset: false,
    prodCount: 0,
  };
  pf.sockets.push(sock);
  pf.defaultSocketId = sid;
  news(S, 'socket_new', { name: sock.name, bus: busLabel(sock.bus, yf) }, 'info');
  return { ok: true, socket: sock };
}

export function buildChipset(S: GameState, sid: number): { ok: boolean; reason?: string } {
  const pf = initPlatform(S);
  const sock = pf.sockets.find((s) => s.id === sid);
  if (!sock) return { ok: false, reason: 'notFound' };
  if (sock.hasChipset) return { ok: false, reason: 'already' };
  const cost = chipsetCost(gameYf(S));
  if (S.company.cash < cost) return { ok: false, reason: 'cash' };
  spend(S, 'design', cost);
  sock.hasChipset = true;
  news(S, 'chipset_built', { name: sock.name, cost: fmtMoney(cost) }, 'good');
  return { ok: true };
}

export function setSdkBudget(S: GameState, v: number): void {
  const pf = initPlatform(S);
  pf.sdkBudget = clamp(Math.round(+v || 0), 0, 200_000_000);
}

export function setCoopMdf(S: GameState, on: boolean): { ok: boolean; reason?: string } {
  if (on && gameYf(S) < 1991) return { ok: false, reason: 'earlyMdf' };
  if (on && S.reg?.rebatesRestrictedUntil && S.day < S.reg.rebatesRestrictedUntil) return { ok: false, reason: 'rebatesBan' };
  const pf = initPlatform(S);
  pf.coopMdf = !!on;
  return { ok: true };
}

export function patchMicrocode(S: GameState, pid: number): { ok: boolean; reason?: string } {
  const pf = initPlatform(S);
  const p = S.products.find((x) => x.id === pid);
  if (!p || p.status === 'recalled') return { ok: false, reason: 'notFound' };
  if (pf.patchedIds.includes(pid)) return { ok: false, reason: 'already' };
  const cost = 2_000_000;
  if (S.company.cash < cost) return { ok: false, reason: 'cash' };
  spend(S, 'recalls', cost);
  const hasSec = !!S.researched.feat.sec || (p.spec.feat || []).includes('sec');
  p.perf = Math.round(p.perf * (hasSec ? 0.98 : 0.94) * 100) / 100;
  pf.patchedIds.push(pid);
  news(S, 'microcode_patched', { name: p.name }, 'info');
  return { ok: true };
}

export function toolchainMult(S: GameState): number {
  const pf = initPlatform(S);
  return 0.92 + 0.2 * clamp(pf.sdkLevel, 0, 1);
}

export function socketAppealMult(S: GameState, socketId: number | undefined, segId: SegmentId): number {
  const pf = initPlatform(S);
  const sock = pf.sockets.find((s) => s.id === (socketId || pf.defaultSocketId));
  if (!sock) return 1;
  const pcSeg = segId === 'mid' || segId === 'low' || segId === 'laptop' || segId === 'server';
  if (!pcSeg) return 1;
  const chipsetBonus = sock.hasChipset ? (segId === 'server' || segId === 'mid' ? 1.07 : 1.03) : 1;
  // Transition cost for brand-new secondary socket (< 1 year, first chip)
  if (sock.id > 1 && sock.prodCount === 0 && S.day - sock.createdDay < 365) {
    return 0.9 * chipsetBonus;
  }
  // AM4-style socket continuity loyalty
  const gens = Math.min(3, sock.prodCount);
  const cont = sock.id === 1 && pf.sockets.length === 1
    ? 1 + 0.025 * Math.min(3, Math.max(0, gens - 1))
    : 1 + 0.05 * gens;
  return cont * chipsetBonus;
}

export function pkgChassisFit(pkgId: string, cooling: CoolingId | undefined, segId: SegmentId): number {
  const cool = coolerById(cooling);
  if (segId === 'laptop' || segId === 'mobile') {
    let m = 1;
    if (pkgId === 'LGA' || pkgId === 'MCM' || pkgId === '3D') m *= segId === 'mobile' ? 0.45 : 0.65;
    else if (pkgId === 'PGA' || pkgId === 'FC') m *= segId === 'mobile' ? 0.55 : 0.8;
    if (cool.id === 'tower') m *= 0.45;
    else if (cool.id === 'passive' && segId === 'mobile') m *= 1.1;
    return m;
  }
  if (segId === 'low' && cool.id === 'tower') return 0.85;
  if ((segId === 'high' || segId === 'server') && cool.id === 'tower') return 1.05;
  return 1;
}

export function onPlatformProductShip(S: GameState, p: Product): void {
  const sock = socketById(S, p.spec.socketId);
  sock.prodCount++;
}

export function platformMonthly(S: GameState, yf: number): void {
  const pf = initPlatform(S);
  if (pf.sdkBudget > 0) {
    const cost = Math.min(S.company.cash * 0.5, pf.sdkBudget);
    if (cost > 0) spend(S, 'lab', cost);
  }
  const ref = Math.max(500_000, labRef() * 0.6);
  const targetLvl = clamp(pf.sdkBudget / ref, 0, 1);
  pf.sdkLevel = clamp(pf.sdkLevel + (targetLvl - pf.sdkLevel) * 0.2, 0, 1);

  if (pf.coopMdf && yf >= 1991 && S.products.some((p) => p.status === 'sale')) {
    const mdfCost = Math.round(logInterp(PRICE_REF, yf) * 5000);
    if (S.company.cash > mdfCost * 3) {
      spend(S, 'marketing', mdfCost);
      S.company.brand = clamp(S.company.brand + 0.25, 0, 100);
    }
  }

  if (yf >= 2018 && !pf.secWaveFired) {
    const hasOoo = S.products.some((p) => p.status === 'sale' && (p.spec.arch || []).includes('ooo'));
    if (hasOoo) {
      pf.secWaveFired = true;
      news(S, 'spectre_wave', {}, 'warn');
    }
  }
}
