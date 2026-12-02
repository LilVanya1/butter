import type { RegulatorKind, RegulatorState } from '../../types/platform';
import type { GameState } from '../../types/state';
import { valuation } from '../economy/books';
import { spend } from '../economy/spend';
import { fmtMoney } from '../format';
import { clamp } from '../math';
import { initPlatform } from '../platform/actions';
import { rnd } from '../research/model';
import { rivalActive } from '../rivals/init';
import { news } from '../tick/news';
import { weightedShare } from '../tick/month';

export const REGULATOR_CHOICES: Record<RegulatorKind, readonly string[]> = {
  antitrust: ['settle', 'contest'],
  patent: ['settle', 'license', 'countersue'],
};

export function initRegulators(S: GameState): RegulatorState {
  if (!S.reg) {
    S.reg = {
      monthsOver70: 0,
      antitrustFired: 0,
      patentFired: 0,
      active: null,
    };
  }
  return S.reg;
}

/** Pure hash in [0, 1) without touching S.rng so save determinism and RNG streams stay untouched. */
function regHash(S: GameState, salt: number): number {
  let h = ((S.setup?.seed ?? 1) ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function applyResolution(S: GameState, c: string, timedOut: boolean): { ok: boolean; reason?: string } {
  const reg = initRegulators(S);
  const ev = reg.active;
  if (!ev) return { ok: false, reason: 'notFound' };
  const opts = REGULATOR_CHOICES[ev.id];
  if (!opts.includes(c)) return { ok: false, reason: 'badTarget' };
  reg.active = null;
  const yf = 1971 + S.day / 365;
  const sh = weightedShare(S, S.lastShares, 'you', yf);

  if (ev.id === 'antitrust') {
    const pf = initPlatform(S);
    if (c === 'settle') {
      const fine = Math.round(ev.fine * (timedOut ? 1.1 : 0.55));
      spend(S, 'recalls', fine);
      pf.coopMdf = false;
      reg.rebatesRestrictedUntil = S.day + 3 * 365;
      S.company.brand = clamp(S.company.brand - 2, 0, 100);
      news(S, 'reg_res_antitrust_settle', { fine: fmtMoney(fine) }, 'warn');
    } else {
      const win = sh < 0.8 && regHash(S, S.day) < 0.35;
      const fine = Math.round(ev.fine * (win ? 0.2 : 1.0));
      spend(S, 'recalls', fine);
      if (!win) {
        pf.coopMdf = false;
        reg.rebatesRestrictedUntil = S.day + 2 * 365;
        S.company.brand = clamp(S.company.brand - 4, 0, 100);
      } else {
        S.company.brand = clamp(S.company.brand - 1, 0, 100);
      }
      news(S, win ? 'reg_res_antitrust_win' : 'reg_res_antitrust_lose', { fine: fmtMoney(fine) }, win ? 'good' : 'warn');
    }
    return { ok: true };
  }

  // Patent dispute resolution
  if (c === 'settle') {
    const fine = Math.round(ev.fine * (timedOut ? 1.15 : 0.65));
    spend(S, 'recalls', fine);
    news(S, 'reg_res_patent_settle', { rival: ev.rivalName || 'Rival', fine: fmtMoney(fine) }, 'warn');
  } else if (c === 'license') {
    const R = rnd(S);
    R.royalties.push({
      key: 'pat:' + ev.subId,
      pct: ev.royaltyPct,
      until: S.day + 4 * 365,
      from: ev.rivalName || 'Patent Pool',
    });
    news(S, 'reg_res_patent_license', { rival: ev.rivalName || 'Rival', pct: (ev.royaltyPct * 100).toFixed(1) }, 'info');
  } else {
    const legal = Math.round(ev.fine * 0.3);
    spend(S, 'recalls', legal);
    const archCount = Object.keys(S.researched.arch).filter((k) => S.researched.arch[k]).length;
    const win = archCount >= 3 || regHash(S, ev.untilDay) < 0.45;
    if (win) {
      const award = Math.round(ev.fine * 0.25);
      S.company.cash += award;
      news(S, 'reg_res_patent_win', { rival: ev.rivalName || 'Rival', cash: fmtMoney(award) }, 'good');
    } else {
      const penalty = Math.round(ev.fine * 0.9);
      spend(S, 'recalls', penalty);
      news(S, 'reg_res_patent_lose', { rival: ev.rivalName || 'Rival', fine: fmtMoney(penalty + legal) }, 'warn');
    }
  }
  return { ok: true };
}

export function resolveRegulator(S: GameState, c: string): { ok: boolean; reason?: string } {
  return applyResolution(S, c, false);
}

export function regulatorsMonthly(S: GameState, yf: number): void {
  const reg = initRegulators(S);
  if (reg.active && S.day >= reg.active.untilDay) {
    applyResolution(S, 'settle', true);
  }
  const sh = weightedShare(S, S.lastShares, 'you', yf);
  if (sh > 0.7) reg.monthsOver70++;
  else reg.monthsOver70 = Math.max(0, reg.monthsOver70 - 1);

  const threshold = S.platform?.coopMdf ? 9 : 12;
  if (
    reg.monthsOver70 >= threshold &&
    !reg.active &&
    !S.fun?.inc &&
    reg.antitrustFired < 3 &&
    S.company.cash > 20_000_000
  ) {
    const fine = Math.round(Math.max(25_000_000, valuation(S) * (sh > 0.8 ? 0.05 : 0.035)));
    reg.active = { id: 'antitrust', subId: 'ftc_eu', untilDay: S.day + 90, fine, royaltyPct: 0 };
    reg.antitrustFired++;
    reg.monthsOver70 = 0;
    news(S, 'reg_antitrust', { share: Math.round(sh * 100), fine: fmtMoney(fine) }, 'warn');
    S._events.push({ type: 'regulator', id: 'antitrust' });
    return;
  }

  if (
    yf >= 1990 &&
    !reg.active &&
    !S.fun?.inc &&
    reg.patentFired < 3 &&
    S.stats.cpusDeveloped >= 2 &&
    sh >= 0.15 &&
    (reg.lastPatentDay === undefined || S.day - reg.lastPatentDay >= 365 * 7) &&
    regHash(S, Math.floor(yf * 12)) < 0.05
  ) {
    const topRival = S.rivals.filter(rivalActive).sort((a, b) => b.brand - a.brand)[0];
    if (!topRival) return;
    const fine = Math.round(Math.max(5_000_000, Math.min(300_000_000, valuation(S) * 0.018)));
    reg.active = {
      id: 'patent',
      subId: 'pat_' + Math.floor(yf),
      rivalName: topRival.name,
      untilDay: S.day + 75,
      fine,
      royaltyPct: 0.015,
    };
    reg.patentFired++;
    reg.lastPatentDay = S.day;
    news(S, 'reg_patent', { rival: topRival.name, fine: fmtMoney(fine) }, 'warn');
    S._events.push({ type: 'regulator', id: 'patent' });
  }
}
