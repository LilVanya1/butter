// Contract economics probe: plays the strong bot and prints every tender (offered price cap vs market) and every
// signed contract (price, unit cost, retail price of the same chip, profit). `npx tsx tests/contract-econ.ts [seed] [diff] [until]`
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as CT from '../src/sim/index.ts';
import { makeBot } from './bot.ts';

const [seed = '12345', diff = 'normal', until = '2031'] = process.argv.slice(2);
const S: any = CT.newGame({ difficulty: diff, seed: +seed, histRivals: true, name: 'Probe', founder: 'Bot' } as any);
const act = makeBot(S, 'bot');
const seen = new Set<number>();
const signed = new Map<number, any>();
const rows: string[] = [];
while (!S.gameOver && CT.gameYear(S) < +until) {
  if (S.day % 30 === 1) act();
  CT.step(S, 1);
  const yf = CT.gameYf(S);
  for (const t of S.contracts?.tenders || []) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    rows.push(`T ${yf.toFixed(1)} ${t.templateId || 'proc:' + t.clientId} ${t.kind} cap=$${t.req.maxPrice} units=${t.unitsTotal} minPerf=${t.req.minPerf} maxW=${t.req.maxPower} nre<=${t.maxNreShare}`);
  }
  for (const c of [...(S.contracts?.active || []), ...(S.contracts?.history || [])]) {
    const p = S.products.find((x: any) => x.id === c.productId);
    const prev = signed.get(c.id);
    signed.set(c.id, { c: JSON.parse(JSON.stringify(c)), cost: p?.unitCost ?? prev?.cost, retail: p?.price ?? prev?.retail, yf: prev?.yf ?? yf });
  }
}
for (const [, v] of signed) {
  const c = v.c;
  const rev = c.unitsDelivered * c.unitPrice;
  rows.push(`C ${v.yf.toFixed(1)} ${c.templateId || 'proc:' + c.clientId} ${c.kind} price=$${c.unitPrice} cap=$${c.req.maxPrice} cost=$${(v.cost ?? 0).toFixed(1)} retail=$${(v.retail ?? 0).toFixed(0)} units=${Math.round(c.unitsDelivered)}/${c.unitsTotal} nre=$${(c.nreTotal / 1e6).toFixed(1)}M rev=$${(rev / 1e6).toFixed(1)}M margin=${v.cost ? ((1 - (v.cost + (c.qualCost || 0)) / c.unitPrice) * 100).toFixed(0) : "?"}% ref=$${c.refPrice ?? "-"} ${c.status}`);
}
rows.push(`score=${CT.score(S)} contractRev=$${((S.stats.contractRevenue || 0) / 1e6).toFixed(0)}M contractProfit=$${((S.stats.contractProfit || 0) / 1e6).toFixed(0)}M totalRev=$${(S.stats.totalRevenue / 1e6).toFixed(0)}M`);
console.log(rows.join('\n'));
