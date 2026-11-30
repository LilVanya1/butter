import type { DesignSpec } from '../../types/design';
import type { GameState, Product, Project } from '../../types/state';
import { gameYf } from '../calendar';
import { evalDesign } from '../design/eval';
import { waferSize } from '../economy/fab';
import { fmtMoney, fmtPerf } from '../format';
import { clamp } from '../math';
import { bestPrice, estimateDemand } from '../market/price';
import { archList } from '../research/actions';
import { news } from '../tick/news';

export function startDesign(S: GameState, spec: DesignSpec): { ok: boolean; reason?: string; project?: Project } {
  const yf = gameYf(S);
  if (!S.researched.node[spec.node] || !S.researched.trans[spec.trans] || !S.researched.pkg[spec.pkg]) return { ok: false, reason: 'tech' };
  spec.arch = archList(S);
  if (!S.researched.arch.smt) spec.smt = false;
  const e = evalDesign(spec, yf, waferSize(S));
  if (e.errors.length) return { ok: false, reason: e.errors[0] };
  if (S.projects.length >= 3) return { ok: false, reason: 'projSlots' };
  if (S.company.cash < e.rdCost * 0.1) return { ok: false, reason: 'cash' };
  const name = (spec.name || '').trim() || ('CPU-' + (S.stats.cpusDeveloped + S.projects.length + 1));
  const p: Project = {
    id: S.nextId++, name, brand: (spec.brand || '').trim(), spec: JSON.parse(JSON.stringify(spec)) as DesignSpec, est: e,
    progress: 0, days: e.rdDays, invest: 1, spent: 0, baseDaily: e.rdCost / e.rdDays, started: S.day,
  };
  S.projects.push(p);
  news(S, 'design_start', { name, days: e.rdDays, cost: fmtMoney(e.rdCost) });
  return { ok: true, project: p };
}

export function setInvest(S: GameState, pid: number, v: number): void {
  S.projects.forEach((p) => { if (p.id === pid) p.invest = clamp(+v, 0.25, 3); });
}

export function cancelProject(S: GameState, pid: number): void {
  const p = S.projects.filter((x) => x.id === pid)[0];
  if (!p) return;
  S.projects = S.projects.filter((x) => x.id !== pid);
  news(S, 'design_cancel', { name: p.name, spent: fmtMoney(p.spent) }, 'warn');
}

export function releaseProduct(S: GameState, p: Project): void {
  const yf = gameYf(S);
  const e = evalDesign(p.spec, yf, waferSize(S));
  const prod: Product = {
    id: p.id, name: p.name, brand: p.brand, spec: p.spec, perf: e.perf, power: e.power, temp: e.temp, ipc: e.ipc,
    transistors: e.transistors, yield: e.yield, unitCost: e.unitCost, dpw: e.dpw, waferCost: e.waferCost, atp: e.atp,
    price: 0, lines: 0, status: 'sale', stock: 0, launch: S.day,
    sold: 0, revenue: 0, profit: 0, pop: 1, rep: 1, avgSales: 0, noSaleDays: 0, seg: {}, peakShare: 0,
    heatLevel: 0, incidents: 0, rdCost: p.spent, monthSold: 0, invWarn: false,
  };
  prod.price = Math.round(bestPrice(S, prod, e.suggestedPrice) * 100) / 100;
  prod.avgSales = Math.max(1, estimateDemand(S, prod) * 0.8);
  S.products.push(prod);
  S.stats.cpusDeveloped++;
  news(S, 'launch', { name: prod.name, perf: fmtPerf(prod.perf), price: fmtMoney(prod.price) }, 'good');
  S._events.push({ type: 'toast', k: 'toast_launch', p: { name: prod.name } });
}
