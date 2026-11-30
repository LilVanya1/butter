import { DEMAND } from '../../data/demand';
import { histChipsOf } from '../../data/history/chips';
import type { HistChip } from '../../data/history/types';
import type { GameState, Rival } from '../../types/state';
import { getLang } from '../../i18n/lang';
import { diff } from '../economy/books';
import { fmtMoney, fmtPerf } from '../format';
import { logInterp, rand } from '../math';
import { news } from '../tick/news';
import { rivalOpexForDie } from './cost';
import { histStats, histUnitCost } from './hist-model';
import { trimLineup } from './init';
import { rivalLaunch } from './launch';

export function histLaunch(S: GameState, r: Rival, c: HistChip, yf: number) {
  const st = histStats(c);
  const uc = histUnitCost(c, yf);
  const opexU = rivalOpexForDie(yf, st.node.idx, st.pkg.chiplet ? st.die / 4 : st.die);
  const full = uc + opexU;
  r.nodeIdx = st.node.idx;
  r.opexU = opexU;
  r.dieRef = st.pkg.chiplet ? st.die / 4 : st.die;
  const en = getLang() === 'en';
  const q = {
    name: c.name, hist: c.idx, seg: {}, mainSeg: c.seg, perf: st.perf, price: st.price2026, unitCost: uc, fullCost: full,
    power: st.power, temp: st.temp, launch: S.day, sold: 0, node: st.node.id, launchPrice: st.price2026,
  };
  r.products.push(q);
  r.lastLaunch = S.day;
  trimLineup(r);
  const node = c.nm >= 1000 ? (c.nm / 1000) + (en ? ' µm' : ' мкм') : c.nm + (en ? ' nm' : ' нм');
  const clock = c.mhz >= 1000
    ? (c.mhz / 1000).toFixed(2).replace(/\.?0+$/, '') + (en ? ' GHz' : ' ГГц')
    : c.mhz + (en ? ' MHz' : ' МГц');
  news(S, 'hist_launch', {
    r: r.name, name: c.name, node, clock, cores: c.cores + '/' + c.thr, perf: fmtPerf(st.perf), price: fmtMoney(st.price2026),
  }, 'chronicle');
  return q;
}

export function histMonthly(S: GameState, r: Rival, yf: number, youShare: number): boolean {
  if (r.dead) return false;
  if (!r.entered) {
    if (yf < (r.enter || 0)) return false;
    r.entered = true;
    r.capacity = Math.max(150, logInterp(DEMAND, yf) * diff(S).demand * (r.capShare || 0));
    news(S, 'hist_enter', { r: r.name }, 'chronicle');
  }
  if (yf >= (r.exit || 9999)) {
    r.dead = true;
    r.exited = true;
    r.products = [];
    const by = r.by ? rivalName(S, r.by) : '';
    news(S, 'hist_exit_' + (r.why || 'fade'), { r: r.name, by }, 'chronicle');
    return false;
  }
  const chips = histChipsOf(r.id);
  while ((r.chipPtr || 0) < chips.length && chips[r.chipPtr || 0].yf + (r.delay || 0) / 12 <= yf) {
    const c = chips[r.chipPtr || 0];
    if (r.cash < 0 && !r.backed && rand(S) < 0.3) {
      r.chipPtr = (r.chipPtr || 0) + 1;
      news(S, 'hist_cancel', { r: r.name, name: c.name }, 'chronicle');
      continue;
    }
    if (youShare > 0.5 && (r.delay || 0) < 6 && rand(S) < 0.1) {
      r.delay = (r.delay || 0) + 1 + Math.floor(rand(S) * 2);
      news(S, 'hist_delay', { r: r.name, name: c.name }, 'chronicle');
      break;
    }
    histLaunch(S, r, c, yf);
    r.chipPtr = (r.chipPtr || 0) + 1;
  }
  if ((r.chipPtr || 0) >= chips.length && r.next && S.day - r.lastLaunch > 540) {
    r.genN = r.genN || 0;
    r.genN++;
    const base = ({ intol: 4, amb: 10, qualcon: 9, samsong: 2600, mediateq: 9600, appel: 6 } as Record<string, number>)[r.id] || 1;
    r.prefixName = r.next.replace('{n}', String(base + r.genN));
    rivalLaunch(S, r, yf, r.focus, 'normal');
  }
  return true;
}

function rivalName(S: GameState, id: string): string {
  if (id === 'you') return S.company.name;
  const r = S.rivals.filter((x) => x.id === id)[0];
  return r ? r.name : id;
}
