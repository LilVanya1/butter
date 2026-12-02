import type { GameState, Product, Rival, RivalProduct } from '../../types/state';
import { gameYf } from '../calendar';
import { histNonX86, x86Mult, x86Share } from '../x86/bonus';
import { rivalEco, rivalEmb } from '../rivals/init';
import { appealVec } from '../design/features';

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
  want?: number;
  segWant?: Record<string, number>;
  share?: Record<string, number>;
  fx?: Record<string, number>;
}

export function offers(S: GameState, yf = gameYf(S)): Offer[] {
  const list: Offer[] = [];
  const boost = S.campaign ? S.campaign.boost : 0;
  const myX86 = x86Mult(S, x86Share(S, 'you'), yf);
  S.products.forEach((p) => {
    if (p.status === 'recalled' || p.status === 'contract') return;
    if (p.status === 'disc' && p.stock < 1) return;
    list.push({
      owner: 'you', p, perf: p.perf, price: p.price, power: p.power, temp: p.temp, brand: S.company.brand,
      age: S.day - p.launch, pop: p.pop, rep: p.rep, boost, x86: p.spec.isa === 'risc' ? 1 : myX86,
      fx: appealVec(p.spec, yf),
    });
  });
  S.rivals.forEach((r) => {
    if (r.dead) return;
    const eco = rivalEco(r, yf);
    const rx = x86Mult(S, x86Share(S, r.id), yf);
    r.products.forEach((q) => {
      list.push({
        owner: r.id, r, q, perf: q.perf, price: q.price, power: q.power, temp: q.temp, brand: r.brand,
        age: S.day - q.launch, pop: 1, rep: eco, boost: r.adBoost || 0,
        x86: q.hist !== undefined && histNonX86(q.hist) ? 1 : rx,
        emb: rivalEmb(r, q),
      });
    });
  });
  return list;
}
