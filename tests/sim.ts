// Headless regression tests for the TypeScript engine (no browser, does not read the legacy game/ folder).
//   npm test            full suite (~1 min)
//   npm run test:quick  data checks + one Normal game + saves
// Expected numbers are the 0.0.3b balance (research by engineers with soft historical years on top of the 0.0.2b design times, derivatives,
// co-development, memory generations and chip features); any change to formulas or data will move them on purpose or by mistake.
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as CT from '../src/sim/index.ts';
import { VERSION, SAVE_FORMAT } from '../src/data/meta.ts';
import { HIST_COMPANIES } from '../src/data/history/companies.ts';
import { HIST_CHIPS } from '../src/data/history/chips.ts';
import { SEGMENTS, segShare } from '../src/data/segments.ts';
import { FRONTIER_CHIPS, frontierChipAt } from '../src/data/frontier.ts';
import { WORLD_EVENTS, LEGACY_WORLD_INDEX, worldEventById } from '../src/data/world.ts';
import { frontier } from '../src/sim/design/price.ts';
import { makeBot, type BotMode } from './bot.ts';
import { yieldAndCost } from '../src/sim/design/yield.ts';
import { lineOpexNode } from '../src/sim/economy/fab.ts';
import { nodeById } from '../src/data/lookup.ts';
import type { GameState } from '../src/types/state.ts';
import { readFileSync } from 'node:fs';
import { achMonthly } from '../src/sim/achievements.ts';

const quick = process.argv.includes('--quick');
let failed = 0;
const t0 = Date.now();
function check(name: string, ok: boolean, info = '') {
  if (!ok) failed++;
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (info ? '  — ' + info : ''));
}

type Diff = 'easy' | 'normal' | 'hard';
function play(difficulty: Diff, seed: number, mode: BotMode, untilYear = 9999, hook?: (S: GameState) => void, economy: 1 | 2 = 2) {
  const S = CT.newGame({ difficulty, seed, histRivals: true, name: 'TestCo', founder: 'Bot', economy });
  const act = makeBot(S, mode, economy === 1 ? 'historical' : 'current');
  const era = { n: 0, all: 0, emb: 0 };
  let ly = 0;
  while (!S.gameOver && CT.gameYear(S) < untilYear) {
    if (S.day % 30 === 1) { act(); if (hook) hook(S); }
    CT.step(S, 1);
    const y = CT.gameYear(S);
    if (y !== ly) {
      ly = y;
      if (y - 1 >= 1990 && y - 1 <= 1998) {
        const sh = (S as any).lastShares || {};
        era.n++; era.emb += (sh.emb || {}).you || 0;
        for (const sg of SEGMENTS) era.all += ((sh[sg.id] || {}).you || 0) * segShare(sg.id, y - 1);
      }
    }
  }
  return { S, share9098: era.n ? era.all / era.n : 0, emb9098: era.n ? era.emb / era.n : 0 };
}
const sc = (S: GameState) => Math.round((S as any).gameOver?.score || 0);
const pct = (x: number) => (x * 100).toFixed(1) + '%';

console.log('Data');
check('VERSION 0.1.0-pre.1', VERSION === '0.1.0-pre.1', VERSION);
check('save format 7', SAVE_FORMAT === 7);
check('21 historical companies', HIST_COMPANIES.length === 21, String(HIST_COMPANIES.length));
check('208 historical chips', HIST_CHIPS.length === 208, String(HIST_CHIPS.length));
check('every chip has a game name and a real ref', HIST_CHIPS.every((c: any) => !!c.name && !!c.ref));
{
  // 0.0.1b sourced anchors (2026 $): MPR 8/1993 Pentium 294 mm² on 0.8 µm costs $483 nominal ≈ $1 130; 386 design $100M (1985) ≈ $313M.
  const yc = yieldAndCost({ node: '800nm', trans: 'BiCMOS', pkg: 'PGA', freq: 60, area: 294 }, 1993.3, 150);
  const full = yc.unitCost + lineOpexNode(nodeById('800nm'), 1993.3) / 2 / yc.goodPerWafer;
  check('Pentium-class 1993 full unit cost $800–1300 (MPR)', full > 800 && full < 1300, '$' + full.toFixed(0));
  const e386 = CT.evalDesign({ node: '1.5um', trans: 'CMOS', pkg: 'PGA', freq: 16, area: 104, cores: 1, l1: 0, l2: 0, l3: 0, smt: false, arch: [] } as any, 1985.8, 100);
  check('386-class design cost $200–400M (MPR/LA Times $100M 1985)', e386.rdCost > 2e8 && e386.rdCost < 4e8, '$' + (e386.rdCost / 1e6).toFixed(0) + 'M');
}

console.log('0.0.2b realism anchors (player design model, Wikipedia «Instructions per second»)');
{
  const ev = (sp: any, y: number) => CT.evalDesign({ cores: 1, l1: 0, l2: 0, l3: 0, smt: false, arch: [], mem: 'async', proc: [], feat: [], ...sp }, y, 150);
  const mips = (name: string, sp: any, y: number, lo: number, hi: number) => {
    const e = ev(sp, y);
    check(`${name}: ${lo}–${hi} MIPS`, e.perf >= lo && e.perf <= hi, e.perf.toFixed(2));
  };
  mips('8086 5 MHz (real 0.33)', { node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 33 }, 1978.4, 0.3, 0.7);
  mips('68000 8 MHz clean 32-bit CISC (real 1.4)', { node: '2um', trans: 'HMOS', pkg: 'DIP', freq: 8, area: 44, isa: 'cisc32' }, 1979.8, 1.25, 1.55);
  mips('80286 12 MHz (real 1.28)', { node: '1.5um', trans: 'HMOS', pkg: 'PGA', freq: 12, area: 49 }, 1982.1, 1.1, 2.0);
  mips('386DX 16 MHz (real 2.15)', { node: '1.5um', trans: 'CMOS', pkg: 'PGA', freq: 16, area: 104 }, 1985.8, 1.9, 2.8);
  mips('R2000 8 MHz RISC (real 5)', { node: '2um', trans: 'CMOS', pkg: 'PGA', freq: 8, area: 80, arch: ['bp'], isa: 'risc', feat: ['risc'] }, 1986, 3.5, 6);
  mips('486DX 25 MHz + 8 KB L1 (real 8.7–20)', { node: '1um', trans: 'CMOS', pkg: 'PGA', freq: 25, area: 163, l1: 8, arch: ['bp'], fpu: true, feat: ['cache', 'fpu'] }, 1989.3, 11, 18);
  mips('Pentium 100 + 256 KB L2 (real 188)', { node: '600nm', trans: 'BiCMOS', pkg: 'PGA', freq: 100, area: 148, l1: 16, l2: 256, arch: ['bp', 'ss'], fpu: true, feat: ['cache', 'cachectl', 'fpu'], mem: 'fpm' }, 1994.2, 110, 220);
  const d386 = ev({ node: '1.5um', trans: 'CMOS', pkg: 'PGA', freq: 16, area: 104 }, 1982).rdDays;
  check('386-class design takes 3–4 years (1982 → Oct 1985)', d386 >= 1095 && d386 <= 1460, d386 + ' days');
  const d4004 = ev({ node: '10um', trans: 'PMOS', pkg: 'DIP', freq: 0.74, area: 12 }, 1970).rdDays;
  check('4004-class design takes 6–12 months', d4004 >= 180 && d4004 <= 365, d4004 + ' days');
}


console.log('Frontier and world events');
{
  const mono = FRONTIER_CHIPS.every((c, i) => i === 0 || (c.yf > FRONTIER_CHIPS[i - 1].yf && c.mips > FRONTIER_CHIPS[i - 1].mips));
  check('frontier records increase in date and MIPS', mono, FRONTIER_CHIPS.map((c) => c.name + '@' + c.y + '=' + c.mips).join(' | '));
  const near = (yf: number, want: number, name: string) => {
    const c = frontierChipAt(yf);
    check(`frontier ${yf}: ${name} ≈ ${want} MIPS`, c.name === name && Math.abs(c.mips - want) / want < 0.02, `${c.name} ${c.mips}`);
  };
  near(1971.0, 0.092, '4004');
  near(1979.8, 1.4, '68000'); // Sep 1979 68000, not the old 0.69 interpolated 'top'
  near(1979.0, 0.58, 'Z-80A'); // before 68000 ships
  near(1994.9, 188, 'Pentagon 100');
  near(1996.0, 541, 'Pentagon Pro 200');
  near(2008.95, 82300, 'Kore i7-920');
  near(2019.95, 749070, 'Ryzon 9 3950X');
  check('frontier() matches the record chip', frontier(1979.8) === frontierChipAt(1979.8).mips);
  check('24 world events with unique ids', WORLD_EVENTS.length === 24 && new Set(WORLD_EVENTS.map((e) => e.id)).size === 24, String(WORLD_EVENTS.length));
  check('legacy world-event index still maps', LEGACY_WORLD_INDEX.length === 11 && worldEventById(LEGACY_WORLD_INDEX[0])?.id === 'oil73' && worldEventById(LEGACY_WORLD_INDEX[10])?.id === 'ai23');
}

console.log('Research 0.0.3b: soft years, engineers, licences');
{
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
  // the curve: 1 year ahead = ×1.75 time, ×5 cost; 2 years = ×3 / ×14.06
  const q0 = CT.techQuote('node', '1um', 1984), q1 = CT.techQuote('node', '1um', 1983), q2 = CT.techQuote('node', '1um', 1982);
  check('on time: base price and time', near(q0.costMult, 1) && q0.days === 200, `×${q0.costMult} ${q0.days} d`);
  check('1 year ahead: time ×1.75, cost ×5', near(q1.timeMult, 1.75) && near(q1.costMult, 5), `×${q1.timeMult} / ×${q1.costMult}`);
  check('2 years ahead: time ×3, cost ×14', near(q2.timeMult, 3) && near(q2.costMult, 14.0625), `×${q2.timeMult} / ×${q2.costMult.toFixed(2)}`);
  const ql = CT.techQuote('node', '1um', 1989);
  check('5 years late: cost ×0.4, time ×0.6', near(ql.costMult, 0.4) && near(ql.timeMult, 0.6), `×${ql.costMult} / ×${ql.timeMult}`);
  const qk = CT.techQuote('arch', 'bp', 1986.5);
  check('the industry already ships it: −15%', qk.known && near(qk.costMult, (1 - 0.12 * 3.5) * 0.85), qk.costMult.toFixed(3));
  // no year lock
  const S = CT.newGame({ difficulty: 'easy', seed: 3, histRivals: true, name: 'T', founder: 'B' } as any);
  const inf = CT.researchInfo(S, 'node', '6um');
  check('no year lock: 6 µm can be started in 1971 (3 years early)', inf.can && inf.quote.ahead === 3, `reason ${inf.reason}, ×${inf.quote.costMult.toFixed(1)} cost`);
  const r = CT.dispatch(S, { t: 'research', cat: 'node', id: '6um' });
  const job = S.researching[0] as any;
  check('start creates a staffed job with materials paid over time', r.ok && job.nominal > 1 && job.mat > 0 && job.matSpent === 0 && S.rnd!.target >= Math.ceil(job.nominal));
  const cash0 = S.company.cash; CT.step(S, 30);
  check('salaries and materials are paid daily', S.company.cash < cash0 && job.matSpent > 0, CT.fmtMoney(cash0 - S.company.cash) + ' / 30 d');
  check('queue + cancel + priority commands', CT.dispatch(S, { t: 'rqueue', cat: 'trans', id: 'NMOS' }).ok && S.rnd!.queue.length === 1 && CT.dispatch(S, { t: 'rcancel', cat: 'node', id: '6um' }).ok && !S.researching.length);
  // T-28 budget guard: the queue starts a topic only with its cost + 3 months of expenses in the bank (NMOS in 1971 is 3 years early)
  S.company.cash = 500e6;
  CT.step(S, 1);
  check('queued topic auto-starts', S.researching.some((j) => j.id === 'NMOS') && !S.rnd!.queue.length);
  // licence: a late follower buys a shipping technology
  const L = CT.newGame({ difficulty: 'easy', seed: 4, histRivals: true, name: 'T', founder: 'B' } as any);
  L.day += 365 * 12; // 1983: PLCC (1982) is licensable from mid-1982
  L.company.cash = 1e9;
  const li = CT.researchInfo(L, 'pkg', 'PLCC');
  const lr = CT.dispatch(L, { t: 'license', cat: 'pkg', id: 'PLCC' });
  check('licence: instant, fee 60% of the quote, royalty for 6 years', lr.ok && !!L.researched.pkg.PLCC && L.rnd!.royalties.length === 1 && CT.royaltyRate(L) === 0.015, CT.fmtMoney(li.licFee));
  check('licensed tech arrives at pilot stage', CT.maturity(L, 'pkg', 'PLCC') === 'pilot');
  check('a process node is licensable only 1.5 years after its date, at 75%', !CT.researchInfo(L, 'node', '2um').licensable && CT.researchInfo(L, 'node', '1.5um').licensable === false && Math.abs(CT.researchInfo(L, 'node', '3um').licFee / CT.researchInfo(L, 'node', '3um').quote.total - 0.75) < 1e-9);
  // replay with the new commands
  const P = CT.newGame({ difficulty: 'normal', seed: 11, histRivals: true, name: 'T', founder: 'B' } as any);
  CT.dispatch(P, { t: 'staff', v: 40 }); CT.dispatch(P, { t: 'rdBudget', v: 120000 });
  CT.dispatch(P, { t: 'rqueue', cat: 'node', id: '6um' }); CT.step(P, 200);
  CT.dispatch(P, { t: 'rmove', cat: 'node', id: '6um', d: 1 }); CT.dispatch(P, { t: 'staff', auto: true }); CT.step(P, 400);
  check('series command',CT.dispatch(P,{t:'series.create',name:'Delta'}).ok);
  CT.dispatch(P,{t:'tutorial',action:'next'});
  const RP = CT.replay((P as any).setup, (P as any).log, P.day);
  check('replay reproduces staff / queue / research', JSON.stringify(JSON.parse(CT.serialize(RP)).state) === JSON.stringify(JSON.parse(CT.serialize(P)).state), `${P.log!.length} commands, staff ${Math.round(P.rnd!.staff)}`);
  // pioneer yields
  const yNow = yieldAndCost({ node: '1um', trans: 'NMOS', pkg: 'DIP', freq: 1, area: 15 }, 1984).yield;
  const yEarly = yieldAndCost({ node: '1um', trans: 'NMOS', pkg: 'DIP', freq: 1, area: 15 }, 1982).yield;
  check('a process run ahead of history yields worse', yEarly < yNow * 0.9, `${(yEarly * 100).toFixed(0)}% vs ${(yNow * 100).toFixed(0)}%`);
}

console.log('Achievements (0.0.4b, humor removed)');
{
  const S: any = CT.newGame({ difficulty: 'normal', seed: 4242, histRivals: true } as any);
  const rng0 = S.rng;
  check('new game has achievement state and no pending incident', !!S.fun && S.fun.inc === null);
  achMonthly(S);
  check('achievement checks never touch the main RNG', S.rng === rng0);
  S.stats.cpusDeveloped = 1;
  achMonthly(S);
  check('first CPU achievement unlocks', S.fun.ach.first !== undefined);
  const b0 = S.company.brand;
  check('legacy incident command is a no-op', CT.dispatch(S, { t: 'incident', c: 'keychain' }).ok && S.company.brand === b0 && !S.fun.inc);
  const raw = readFileSync(new URL('./fixtures/save-0.0.3b-incident-1990.json', import.meta.url), 'utf8');
  const O = CT.deserialize(raw);
  check('pending joke scandal is dropped on load', !!O.fun && O.fun.inc === null);
  check('joke achievement ids are dropped on load', O.fun.ach.k640 === undefined && O.fun.ach.nice === undefined && O.fun.ach.keychain === undefined && O.fun.ach.bar === undefined);
  check('joke news lines are stripped on load', !O.news.some((n: { k: string }) => n.k === 'fun_gag' || n.k === 'fun_quirk' || n.k === 'fun_slogan' || n.k === 'fun_oc' || n.k.startsWith('fun_inc_') || n.k.startsWith('fun_res_')));
}

// 0.0.4b calibration history in tests/sim.ts (seed 12345 Normal):
//  - Phase 0 (4.19M): baseline 4 segments (high/mid/low/emb) before contracts/laptop/server/mobile.
//  - Phase 2 (2.70M): laptop (1990+), server (1995+), mobile (2007+) shifted ~45% of late-era demand and sdkLevel decayed without budget while legacy bot didn't target them.
//  - Phase 3-4 (2.59M-2.69M): HBM/NPU research + crisis 2x inventory carrying + patent/antitrust settlements.
//  - Phase 5 (4.50M after COTS 0% NRE vs custom rebalance + real rival chip bids): bot bids contracts (incl. IBN PC 1980), designs laptop/server/mobile SKUs, funds SDK/chipset/Co-op MDF, and manages regulators.
//  - Phase 6 (4.90M after historical/procedural contracts realism rebalance & top-10% crunch speed fix): realistic 1971-2022 tender volumes & prices plus uncapped lab crunch multiplier.
//  - 0.0.5b contract ships remaining warehouse stock (not just daily quota): normal 4.67M / easy 6.18M / hard 3.86M / naive 2454. Strong bots up because deals close from stock and leftover returns to retail.
//  - Audit 2026-12-03 (normal 3.57M / easy 5.28M / hard 3.29M; naive 2596): generated tenders no longer ask embedded/auto
//    customers for flagship speed in 30–80M-unit lots (GM 1998: 290 MIPS / 38M units → ~45 MIPS / ~10M units), so the
//    oversized procedural contract income is gone (main drop on seed 12345 / 7 / 2026); 13 new historical tenders
//    (Game Boy, N64, GameCube, Xbox, PS3, Wii, iPhone, PS4, Switch, …) send more revenue/brand to rivals that win them, and
//    on seed 12345 the bot now takes the Game Boy deal and misses PS2. Contract chips no longer silently stop shipping
//    (fewer breaches/penalties), contract lines add on top of retail lines. Easy > normal > hard now (hard was ≈ normal).
//    20-seed medians (npm run balance): strong 5.18M / 4.27M / 3.62M on easy / normal / hard — up on normal & hard.
//  - Custom-chip reuse / ship-on-bind (2026-12-03): leftover warehouse ships the day a serial OEM bid is signed,
//    not the next dawn. Calibration barely moves: normal 4,673,713 → 4,673,817, easy 6,156,567 → 6,157,024,
//    hard 3,844,991 → 3,845,103 (naive unchanged).
//  - 0.0.5b contract prices + user satisfaction (2026-12-04), two steps:
//    1) sourced reference prices, buyer ceiling, own-retail cap, cost-plus ≤ 15 %, price-down (REALISM.md §14): contracts
//       no longer pay 5–10× retail → normal 4,673,817 → 4,268,897, easy 6,157,024 → 5,170,085, hard 3,845,103 → 3,577,621.
//    2) user satisfaction / word of mouth (±12 % chip demand, ±0.5 brand a month): the strong bot sells good-value chips
//       (satisfaction ≈ 65–90) and gains brand and demand → normal 4,887,443, easy 5,454,423, hard 4,146,699; naive
//       sells overpriced obsolete chips (satisfaction < 50) and still goes bankrupt (2454 → 2610).
//    3) T-28 audit 058 fixes A1–B11: OEM contracts leave the 25 % retail floor (A3), contracts behind schedule get lines
//       first (A5), the win threshold is the best rival + 0.005 instead of ≤ 0.99 (B7), two cheap on-time process techs
//       in 1971/1973 that the bots research (B10), the auto-hiring budget guard (B11). The strong bot keeps more retail
//       and loses fewer late-delivery penalties → normal 5,580,192, easy 6,855,174, hard 4,847,825; naive still goes
//       bankrupt (2610 → 1373: it now loses the tenders it used to win at 0.99).
//    4) B12: cores below the era's smallest complete CPU lose speed, flagship/server buyers drop chips under half the
//       segment target (REALISM §15.2): normal 5,685,355, easy 6,719,609, hard 4,797,533, naive 1304 (±2 %).
//    5) B13: dated clients and models (terminal-maker OEM before Compaq/Dell 1984, x86-only PC tenders, fabless 1984,
//       foundry 1987, era flavour news): normal 5,679,582, easy 6,728,082, hard 4,837,015, naive 1304 (< 1 %).
//    6) B14: phone SoCs (Qualcon/Samsong/MediaTeq/Nvidea) no longer sell in laptops and desktops before ARM PCs (they
//       held ~50 % of notebooks and ~25 % of budget desktops in 2012–2020); that demand now goes to x86 chips, mostly the
//       bot's: normal 6,693,118 (+18 %), easy 7,685,463 (+14 %), hard 5,788,929 (+20 %), naive 1304. Rival credit lines
//       barely move the score.
//    7) B15: console tenders carry real volumes (PS1 14M → 75M, Switch 40M → 130M, NES 7.5M → 30M …, REALISM §15.5).
//       The bot now delivers NES/Game Boy/Genesis (30/45/20M units) on lines that used to make retail chips and the
//       capacity check keeps it out of the biggest late deals: normal 6,027,289 (−10 %), easy 7,892,362 (+3 %),
//       hard 5,696,378 (−2 %), naive 1304.
//    8) C19: the valuation keeps chips in development (60 % of spend) and fresh nodes (up to 50 % of cost) as assets,
//       so the end valuation and the loan limit along the way are a little higher: normal 6,095,905 (+1.1 %),
//       easy 8,020,040 (+1.6 %), hard 5,768,715 (+1.3 %), naive 1315 (bankrupt as before).
//    9) T-30: Intol 80286-12 / 386DX-20 speed grades and the Sep 1986 x86 lock-in step keep Intol at ~15–20 % of the late-1980s
//       market (was 1–3 %); console tenders follow the launch calendar (Famicom, Mega Drive, PS1, PS2, Xbox 360, PS5 earlier);
//       the smart draft (not used by the strong bot) is unchanged for it: normal 6,020,009 (−1.2 %), easy 7,869,902 (−1.9 %),
//       hard 5,775,711 (+0.1 %), naive 1315. Then the allocator runs contracts less than a day ahead as overdue and serves the
//       most overdue first (chaos fuzz s22): easy 7,869,907 (+5), hard 5,775,703 (−8), normal and naive unchanged.
console.log('Full games to 2030 (expected 0.0.4b audit calibrated scores)');
// Keep both baselines. Economy 2 prices chipsets and ranks demand by the return on a line.
const games: [Diff, number, BotMode, string, number, number][] = [
  ['normal', 12345, 'bot', 'end', 6020009, 6768313],
  ['easy', 7, 'bot', 'end', 7869907, 8239195],
  ['hard', 2026, 'bot', 'end', 5775703, 6068776],
  ['normal', 7, 'naive', 'bankrupt', 1315, 1315],
];
let normalGame: GameState | null = null;
for (const [d, seed, mode, reason, score, currentScore] of quick ? games.slice(0, 1) : games) {
  const historical = play(d, seed, mode, 9999, undefined, 1).S;
  check(`historical ${d} seed ${seed} ${mode}: ${reason}, score ${score}`, historical.gameOver?.reason === reason && sc(historical) === score, `got ${historical.gameOver?.reason} ${sc(historical)}`);
  const r = play(d, seed, mode);
  const go = (r.S as any).gameOver || {};
  check(`current ${d} seed ${seed} ${mode}: ${reason}, score ${currentScore}`, go.reason === reason && sc(r.S) === currentScore, `got ${go.reason} ${sc(r.S)}`);
  if (d === 'normal' && mode === 'bot') {
    normalGame = r.S;
    check('Normal bot share 1990–98 within 50–80%', r.share9098 > 0.5 && r.share9098 < 0.8, pct(r.share9098));
    check('Normal bot embedded share 1990–98 within 40–75%', r.emb9098 > 0.4 && r.emb9098 < 0.75, pct(r.emb9098));
    // 0.0.3b: the strong bot (research on the historical date) is ready between H and the first shipping chip
    const done = (r.S as any).rnd.done as Record<string, number>;
    let ok = 0, tot = 0;
    for (const cat of CT.TECH_CATS) for (const it of CT.TECH_LISTS[cat]) {
      const d = done[cat + ':' + it.id];
      if (d === undefined || it.year <= 1971) continue;
      const yf = CT.yearFrac(d), ship = it.ship ?? it.year + 1;
      tot++; if (yf >= it.year - 0.5 && yf <= Math.max(ship, it.year + 1.5) + 0.5) ok++;
    }
    check('timeline: ≥ 85% of techs ready in [H − 0.5, max(ship, H + 1.5) + 0.5]', ok / tot >= 0.85, `${ok}/${tot}`);
    const histDone = [...(r.S.contracts?.active || []), ...(r.S.contracts?.history || [])];
    const ibnWon = histDone.some((c: any) => c.templateId === 'ibn_pc_1980');
    check('normal 12345 strong bot wins IBN PC 1980 & >= 3 contracts', ibnWon && histDone.length >= 3, `ibn=${ibnWon} total=${histDone.length}`);
  }
}
// 0.0.4b §8: post-2005 laptop/mobile efficiency beats hot desktop heater of similar perf
{
  const laptopSeg = SEGMENTS.find((s) => s.id === 'laptop')!;
  const mobileSeg = SEGMENTS.find((s) => s.id === 'mobile')!;
  const fr2012 = frontier(2012);
  const anchor = CT.segAnchor(laptopSeg, 2012);
  const cool = { perf: fr2012 * 0.5, price: anchor, power: 18, temp: 62, brand: 70, age: 30, coolCost: 2, platFx: { laptop: 1.1, mobile: 1.1 } };
  const hot = { perf: fr2012 * 0.5, price: anchor, power: 145, temp: 89, brand: 70, age: 30, coolCost: 45, platFx: { laptop: 0.55, mobile: 0.35 } };
  check('post-2005 efficient chip outperforms hot heater on laptop & mobile', CT.attract(laptopSeg, cool, 2012) > CT.attract(laptopSeg, hot, 2012) * 2 && CT.attract(mobileSeg, cool, 2012) > CT.attract(mobileSeg, hot, 2012) * 3);
}
if (!quick && normalGame) {
  // 0.0.3b: no dominant research strategy — rushing ahead of history and following late are viable but not better
  const strong = sc(normalGame);
  for (const m of ['rusher', 'follower'] as BotMode[]) {
    const r = play('normal', 12345, m);
    const go = (r.S as any).gameOver || {};
    check(`${m} (normal 12345) survives and does not beat strong by > 10%`, go.reason === 'end' && sc(r.S) < strong * 1.1, `${go.reason} ${sc(r.S)} vs ${strong}`);
  }
}

console.log('Saves');
{
  const mid = play('normal', 99, 'bot', 1990).S;
  const j = CT.serialize(mid);
  const A = CT.deserialize(j), B = CT.deserialize(j);
  CT.step(A, 3650); CT.step(B, 3650);
  check('round-trip: two loads of one save stay identical for 10 years', A.rng === B.rng && A.company.cash === B.company.cash && A.day === B.day);
  check('re-serialize is stable', CT.serialize(CT.deserialize(j)).length === j.length);
  const old = JSON.parse(j); delete old.state.x86;
  const M = CT.deserialize(JSON.stringify(old)) as any;
  check('2.1.0 save without x86 state migrates silently', !!M.x86 && M.x86.fired.length >= 2 && !M._legacy, JSON.stringify(M.x86?.fired));
  const leg = JSON.parse(j); leg.format = 2; leg.version = '2.0.0';
  const L = CT.deserialize(JSON.stringify(leg)) as any;
  check('format 2 save loads with legacy flag', L._legacy === '2.0.0' && L.histRivals === false);
  leg.format = 1;
  let code = '';
  try { CT.deserialize(JSON.stringify(leg)); } catch (e: any) { code = e.code; }
  check('format 1 save is refused (oldSave)', code === 'oldSave');
  if (normalGame) check('finished 2030 game serializes', CT.serialize(normalGame).length > 100000);
  // 0.0.2b: command log — setup + log rebuilds the game exactly.
  const R = CT.replay((mid as any).setup, (mid as any).log, mid.day);
  check('replay(setup, log) reproduces the game bit for bit', JSON.stringify(JSON.parse(CT.serialize(R)).state) === JSON.stringify(JSON.parse(j).state), (mid as any).log.length + ' commands');
  // 0.0.2b: real 0.0.1b saves (generated by the 0.0.1b code) still load and keep playing.
  for (const f of ['save-0.0.1b-normal-1990.json', 'save-0.0.1b-easy-2004.json', 'save-0.0.2b-normal-1993.json', 'save-0.0.2b-hard-2006.json']) {
    const O = CT.deserialize(readFileSync(new URL('./fixtures/' + f, import.meta.url), 'utf8')) as any;
    const y0 = CT.gameYear(O);
    const act = makeBot(O, 'bot');
    while (!O.gameOver && CT.gameYear(O) < y0 + 5) { if (O.day % 30 === 1) act(); CT.step(O, 1); }
    check(`old save ${f} migrates and plays 5 more years`, !O._legacy && !!O.researched.mem.async && O.realtimeFrom !== undefined && !!O.rnd && !!O.fun && O.rnd.staff >= 10 && Number.isFinite(O.company.cash) && !O.gameOver, CT.fmtDate(O.day) + ' cash ' + CT.fmtMoney(O.company.cash) + ' staff ' + Math.round(O.rnd?.staff));
  }
}

if (!quick) {
  console.log('x86 entry windows (easy, seed 5)');
  for (const route of ['second', 'clone', 'buy']) {
    let got: any = null;
    const r = play('easy', 5, 'bot', 2002, (S) => {
      const open = CT.x86OpenRoute(S, CT.gameYf(S));
      if (!got && open && open.id === route && CT.canLicenseX86(S)) got = CT.dispatch(S, { t: 'x86' });
    });
    const x = (r.S as any).x86;
    check(`route ${route}: licence bought in its window`, !!got && got.ok && (x.route === route || (x.failed || []).indexOf(route) >= 0), JSON.stringify(got) + ' licensed=' + x.licensed);
  }
  const late = play('easy', 5, 'bot', 2001).S as any;
  check('all 5 x86 events fired by 2001', late.x86.fired.length === 5, late.x86.fired.join(','));
  check('door closed after 2000', !CT.canLicenseX86(late));
}

console.log(`\n${failed ? failed + ' FAILED' : 'ALL PASSED'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(failed ? 1 : 0);
