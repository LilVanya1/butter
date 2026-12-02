import { crisisHoldingMult } from '../../data/crises';
import { WAFERS_PER_LINE_MONTH } from '../../data/economy';
import type { GameState } from '../../types/state';
import { gameYf } from '../calendar';
import { lineOpex } from '../economy/fab';
import { overheadDay } from '../economy/books';
import { spend } from '../economy/spend';
import { effectiveFoundryLines, fablessWaferMult, foundryDay } from '../foundry/actions';

export function productionDay(S: GameState): void {
  const yf = gameYf(S);
  const availLines = effectiveFoundryLines(S, yf);
  let linesFree = availLines;
  const perLineDay = WAFERS_PER_LINE_MONTH / 30;
  const active = S.products.filter((p) => p.status === 'sale' || p.status === 'contract');
  active.forEach((p) => { p.prodLines = 0; });
  active.forEach((p) => {
    if (p.lines > 0) { const n = Math.min(p.lines, linesFree); p.prodLines = n; linesFree -= n; }
  });
  const autos = active.filter((p) => p.lines === 0);
  const need = autos.map((p) => {
    const ac = p.contractId !== undefined ? S.contracts?.active.find((x) => x.id === p.contractId && x.status === 'active') : undefined;
    const cDaily = ac ? Math.min(ac.unitsTotal / Math.max(1, ac.durationDays), Math.max(0, ac.unitsTotal - ac.unitsDelivered)) : 0;
    const target = Math.max(p.avgSales * 60, cDaily * 30, 5);
    const deficit = Math.max(0, target - p.stock);
    return deficit / Math.max(1e-9, p.dpw * p.yield) / perLineDay / 20;
  });
  const totalNeed = need.reduce((a, b) => a + b, 0);
  if (totalNeed > 0) {
    const scale = Math.min(1, linesFree / totalNeed);
    autos.forEach((p, i) => { p.prodLines = need[i] * scale; });
  }
  const isFabless = S.foundry?.bizModel === 'fabless';
  let used = 0;
  active.forEach((p) => {
    if ((p.prodLines || 0) <= 0) return;
    const wafers = (p.prodLines || 0) * perLineDay;
    used += p.prodLines || 0;
    const good = wafers * p.dpw * p.yield;
    p.stock += good;
    const wfMult = isFabless ? fablessWaferMult(S, p, yf) : 1;
    spend(S, 'wafers', wafers * p.waferCost * wfMult + good * (p.atp || 0));
    p.invWarn = p.lines > 0 && p.stock > Math.max(p.avgSales, 1) * 180;
  });
  S.fab.used = used;
  if (S.fab.lines > 0 && !isFabless) spend(S, 'fab', S.fab.lines * lineOpex(S));
  foundryDay(S, yf);
  spend(S, 'overhead', overheadDay(S));
  let inv = 0;
  S.products.forEach((p) => { inv += p.stock * p.unitCost; });
  S.inventoryValue = inv;
  spend(S, 'holding', inv * 0.0004 * crisisHoldingMult(S));
}
