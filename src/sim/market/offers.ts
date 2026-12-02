import { activeSegments } from '../../data/segments';
import { coolerById } from '../../data/sockets';
import type { GameState, Product, Rival, RivalProduct } from '../../types/state';
import { gameYf } from '../calendar';
import { histNonX86, x86Mult, x86Share } from '../x86/bonus';
import { rivalEco, rivalEmb } from '../rivals/init';
import { appealVec } from '../design/features';
import { pkgChassisFit, socketAppealMult, toolchainMult } from '../platform/actions';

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

export function offers(S: GameState, yf = gameYf(S)): Offer[] {
  const list: Offer[] = [];
  const boost = S.campaign ? S.campaign.boost : 0;
  const myX86 = x86Mult(S, x86Share(S, 'you'), yf);
  const segs = activeSegments(yf);
  const tc = toolchainMult(S);
  const mdf = S.platform?.coopMdf && yf >= 1991;
  const patchedIds = S.platform?.patchedIds || [];
  const secWave = !!S.platform?.secWaveFired;
  S.products.forEach((p) => {
    if (p.status === 'recalled' || p.status === 'contract') return;
    if (p.status === 'disc' && p.stock < 1) return;
    const platFx: Record<string, number> = {};
    const ecoFx: Record<string, number> = {};
    const relFx: Record<string, number> = {};
    const cool = p.spec.cooling ? coolerById(p.spec.cooling) : null;
    const coolCost = cool ? cool.cost : (yf >= 1995 ? 10 : 0);
    const hasOoo = !!(p.spec.arch && p.spec.arch.includes('ooo'));
    const hasSec = !!(p.spec.feat && p.spec.feat.includes('sec'));
    const hasNx = !!(p.spec.feat && p.spec.feat.includes('nx'));
    const isPatched = patchedIds.includes(p.id);
    segs.forEach((sg) => {
      platFx[sg.id] = pkgChassisFit(p.spec.pkg, p.spec.cooling, sg.id) * socketAppealMult(S, p.spec.socketId, sg.id);
      let eco = sg.id === 'emb' ? 1 : tc;
      if (mdf && (sg.id === 'mid' || sg.id === 'low' || sg.id === 'laptop')) eco *= 1.09;
      ecoFx[sg.id] = eco;
      let rel = p.spec.strictVal && (sg.id === 'server' || sg.id === 'emb') ? 1.06 : 1;
      if (hasNx && yf >= 2005 && sg.id === 'server') rel *= 1.04;
      if (secWave && hasOoo && !hasSec && !isPatched && sg.id === 'server') rel *= 0.88;
      relFx[sg.id] = rel;
    });
    list.push({
      owner: 'you', p, perf: p.perf, price: p.price, power: p.power, temp: p.temp, brand: S.company.brand,
      age: S.day - p.launch, pop: p.pop, rep: p.rep, boost, x86: p.spec.isa === 'risc' ? 1 : myX86,
      fx: appealVec(p.spec, yf), coolCost, platFx, ecoFx, relFx,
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
