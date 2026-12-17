import { activeSegments } from '../../data/segments';
import { coolerById } from '../../data/sockets';
import type { DesignSpec } from '../../types/design';
import type { GameState, Product, Rival, RivalProduct } from '../../types/state';
import { gameYf } from '../calendar';
import { histNonX86, x86Mult, x86Share } from '../x86/bonus';
import { rivalEco, rivalEmb } from '../rivals/init';
import { appealVec } from '../design/features';
import { pkgChassisFit, socketAppealMult, toolchainMult } from '../platform/actions';
import { canSellRetail } from '../products/actions';
import { launchInterest } from '../series/reputation';
import { satDemandMult } from './satisfaction';

export interface SpecOfferFactors {
  fx: Record<string, number>;
  coolCost: number;
  platFx: Record<string, number>;
  ecoFx: Record<string, number>;
  relFx: Record<string, number>;
  x86: number;
}

/** Platform, ecosystem, cooling, security and x86 demand factors shared by shipped products and Design estimates. */
export function specOfferFactors(S: GameState, spec: DesignSpec, prodId?: number, yf = gameYf(S)): SpecOfferFactors {
  const segs = activeSegments(yf);
  const myX86 = x86Mult(S, x86Share(S, 'you'), yf);
  const tc = toolchainMult(S);
  const mdf = !!(S.platform?.coopMdf && yf >= 1991);
  const patchedIds = S.platform?.patchedIds || [];
  const secWave = !!S.platform?.secWaveFired;
  const platFx: Record<string, number> = {};
  const ecoFx: Record<string, number> = {};
  const relFx: Record<string, number> = {};
  const cool = spec.cooling ? coolerById(spec.cooling) : null;
  const coolCost = cool ? cool.cost : (yf >= 1995 ? 10 : 0);
  const hasOoo = !!(spec.arch && spec.arch.includes('ooo'));
  const hasSec = !!(spec.feat && spec.feat.includes('sec'));
  const hasNx = !!(spec.feat && spec.feat.includes('nx'));
  const isPatched = prodId !== undefined && patchedIds.includes(prodId);
  segs.forEach((sg) => {
    platFx[sg.id] = pkgChassisFit(spec.pkg, spec.cooling, sg.id) * socketAppealMult(S, spec.socketId, sg.id);
    let eco = sg.id === 'emb' ? 1 : tc;
    if (mdf && (sg.id === 'mid' || sg.id === 'low' || sg.id === 'laptop')) eco *= 1.09;
    ecoFx[sg.id] = eco;
    let rel = spec.strictVal && (sg.id === 'server' || sg.id === 'emb') ? 1.06 : 1;
    if (hasNx && yf >= 2005 && sg.id === 'server') rel *= 1.04;
    if (secWave && hasOoo && !hasSec && !isPatched && sg.id === 'server') rel *= 0.88;
    relFx[sg.id] = rel;
  });
  return {
    fx: appealVec(spec, yf),
    coolCost,
    platFx,
    ecoFx,
    relFx,
    x86: spec.isa === 'risc' ? 1 : myX86,
  };
}

export interface Offer {
  owner: string;
  p?: Product;
  r?: Rival;
  q?: RivalProduct;
  perf: number;
  price: number;
  power: number;
  temp: number;
  brand: number;
  age: number;
  pop: number;
  rep: number;
  boost: number;
  x86: number;
  emb?: number;
  coolCost?: number;
  platFx?: Record<string, number>;
  ecoFx?: Record<string, number>;
  relFx?: Record<string, number>;
  want?: number;
  segWant?: Record<string, number>;
  share?: Record<string, number>;
  fx?: Record<string, number>;
}

/**
 * T-28 (audit 058 #14): a phone SoC is not a laptop CPU until laptops can run on it. Windows RT (2012, ~0.1 % of PCs) and the first
 * Windows-on-Snapdragon laptops (835, 2018) stayed near 0 % of notebook shipments; ARM Chromebooks were a niche; the
 * shift starts with Apple M1 (Nov 2020) and Snapdragon X Elite (2024). Before that only x86 chips sell in notebooks
 * and desktops; the factor applies to the phone-SoC vendors' chips in every PC segment.
 */
export const PHONE_SOC_VENDORS: readonly string[] = ['qualcon', 'samsong', 'mediateq', 'nvidea'];

export function phoneSocLaptopFx(yf: number): number {
  return yf < 2018 ? 0.002 : yf < 2020.8 ? 0.02 : yf < 2024.5 ? 0.1 : 0.3;
}

export function offers(S: GameState, yf = gameYf(S)): Offer[] {
  const list: Offer[] = [];
  const boost = S.campaign ? S.campaign.boost : 0;
  S.products.forEach((p) => {
    if (p.status === 'recalled' || !canSellRetail(S, p)) return;
    if (p.status === 'disc' && p.stock < 1) return;
    if (p.status === 'contract' && p.stock < 1) return;
    const f = specOfferFactors(S, p.spec, p.id, yf);
    list.push({
      owner: 'you', p, perf: p.perf, price: p.price, power: p.power, temp: p.temp, brand: S.company.brand,
      age: S.day - p.launch, pop: p.pop, rep: p.rep * satDemandMult(p) * (1 + launchInterest(p,S.day)), boost,
      x86: f.x86, fx: f.fx, coolCost: f.coolCost, platFx: f.platFx, ecoFx: f.ecoFx, relFx: f.relFx,
    });
  });
  S.rivals.forEach((r) => {
    if (r.dead) return;
    const eco = rivalEco(r, yf);
    const rx = x86Mult(S, x86Share(S, r.id), yf);
    r.products.forEach((q) => {
      const rNonX86 = q.hist !== undefined && histNonX86(q.hist);
      const rCool = q.power <= 12 ? 0 : q.power > 130 ? 35 : yf >= 1995 ? 10 : 0;
      const ecoFx: Record<string, number> = {};
      if (rNonX86 && yf >= 2007) ecoFx.mobile = 1.25;
      else if (yf >= 2007) ecoFx.mobile = 0.82;
      if (yf >= 2010 && q.mainSeg === 'low') ecoFx.low = 1.08;
      if (PHONE_SOC_VENDORS.includes(r.id)) {
        // a phone SoC is a phone chip first: full mobile ecosystem, and PCs only as far as PCs ran on ARM
        ecoFx.mobile = 1.25;
        const pc = phoneSocLaptopFx(yf);
        for (const sg of ['laptop', 'low', 'mid', 'high', 'server']) ecoFx[sg] = pc;
      }
      list.push({
        owner: r.id, r, q, perf: q.perf, price: q.price, power: q.power, temp: q.temp, brand: r.brand,
        age: S.day - q.launch, pop: 1, rep: eco, boost: r.adBoost || 0,
        x86: rNonX86 ? 1 : rx,
        emb: rivalEmb(r, q), coolCost: rCool, ecoFx,
      });
    });
  });
  return list;
}
