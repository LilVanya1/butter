// Headless regression tests for the TypeScript engine (no browser, does not read the legacy game/ folder).
//   npm test            full suite (~1 min)
//   npm run test:quick  data checks + one Normal game + saves
// Expected numbers are the 0.0.2b balance (realistic 3–4 year design times, research at design-start years, derivatives,
// co-development, memory generations and chip features); any change to formulas or data will move them on purpose or by mistake.
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as CT from '../src/sim/index.ts';
import { VERSION, SAVE_FORMAT } from '../src/data/meta.ts';
import { HIST_COMPANIES } from '../src/data/history/companies.ts';
import { HIST_CHIPS } from '../src/data/history/chips.ts';
import { SEGMENTS } from '../src/data/segments.ts';
import { FRONTIER_CHIPS, frontierChipAt } from '../src/data/frontier.ts';
import { WORLD_EVENTS, LEGACY_WORLD_INDEX, worldEventById } from '../src/data/world.ts';
import { frontier } from '../src/sim/design/price.ts';
import { makeBot, type BotMode } from './bot.ts';
import { yieldAndCost } from '../src/sim/design/yield.ts';
import { lineOpexNode } from '../src/sim/economy/fab.ts';
import { nodeById } from '../src/data/lookup.ts';
import type { GameState } from '../src/types/state.ts';
import { readFileSync } from 'node:fs';

const quick = process.argv.includes('--quick');
let failed = 0;
const t0 = Date.now();
function check(name: string, ok: boolean, info = '') {
  if (!ok) failed++;
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (info ? '  — ' + info : ''));
}

type Diff = 'easy' | 'normal' | 'hard';
function play(difficulty: Diff, seed: number, mode: BotMode, untilYear = 9999, hook?: (S: GameState) => void) {
  const S = CT.newGame({ difficulty, seed, histRivals: true, name: 'TestCo', founder: 'Bot' } as any);
  const act = makeBot(S, mode);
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
        for (const sg of SEGMENTS) era.all += ((sh[sg.id] || {}).you || 0) * sg.share;
      }
    }
  }
  return { S, share9098: era.n ? era.all / era.n : 0, emb9098: era.n ? era.emb / era.n : 0 };
}
const sc = (S: GameState) => Math.round((S as any).gameOver?.score || 0);
const pct = (x: number) => (x * 100).toFixed(1) + '%';

console.log('Data');
check('VERSION 0.0.2b', VERSION === '0.0.2b', VERSION);
check('save format 4', SAVE_FORMAT === 4);
check('21 historical companies', HIST_COMPANIES.length === 21, String(HIST_COMPANIES.length));
check('206 historical chips', HIST_CHIPS.length === 206, String(HIST_CHIPS.length));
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
  mips('80286 12 MHz (real 1.28)', { node: '1.5um', trans: 'HMOS', pkg: 'PGA', freq: 12, area: 49 }, 1982.1, 1.1, 2.0);
  mips('386DX 16 MHz (real 2.15)', { node: '1.5um', trans: 'CMOS', pkg: 'PGA', freq: 16, area: 104 }, 1985.8, 1.9, 2.8);
  mips('R2000 8 MHz RISC (real 5)', { node: '2um', trans: 'CMOS', pkg: 'PGA', freq: 8, area: 80, arch: ['bp'], isa: 'risc', feat: ['risc'] }, 1986, 3.5, 6);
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

console.log('Full games to 2030 (expected 0.0.2b scores)');
const games: [Diff, number, BotMode, string, number][] = quick
  ? [['normal', 12345, 'bot', 'end', 4668957]]
  : [['normal', 12345, 'bot', 'end', 4668957], ['easy', 7, 'bot', 'end', 6058818], ['hard', 2026, 'bot', 'end', 3972190], ['normal', 7, 'naive', 'bankrupt', 29883]];
let normalGame: GameState | null = null;
for (const [d, seed, mode, reason, score] of games) {
  const r = play(d, seed, mode);
  const go = (r.S as any).gameOver || {};
  check(`${d} seed ${seed} ${mode}: ${reason}, score ${score}`, go.reason === reason && sc(r.S) === score, `got ${go.reason} ${sc(r.S)}`);
  if (d === 'normal' && mode === 'bot') {
    normalGame = r.S;
    check('Normal bot share 1990–98 within 50–80%', r.share9098 > 0.5 && r.share9098 < 0.8, pct(r.share9098));
    check('Normal bot embedded share 1990–98 within 40–75%', r.emb9098 > 0.4 && r.emb9098 < 0.75, pct(r.emb9098));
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
  for (const f of ['save-0.0.1b-normal-1990.json', 'save-0.0.1b-easy-2004.json']) {
    const O = CT.deserialize(readFileSync(new URL('./fixtures/' + f, import.meta.url), 'utf8')) as any;
    const y0 = CT.gameYear(O);
    const act = makeBot(O, 'bot');
    while (!O.gameOver && CT.gameYear(O) < y0 + 5) { if (O.day % 30 === 1) act(); CT.step(O, 1); }
    check(`0.0.1b save ${f} migrates and plays 5 more years`, !O._legacy && !!O.researched.mem.async && O.realtimeFrom !== undefined && Number.isFinite(O.company.cash) && !O.gameOver, CT.fmtDate(O.day) + ' cash ' + CT.fmtMoney(O.company.cash));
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
  check('all 4 x86 events fired by 2001', late.x86.fired.length === 4, late.x86.fired.join(','));
  check('door closed after 2000', !CT.canLicenseX86(late));
}

console.log(`\n${failed ? failed + ' FAILED' : 'ALL PASSED'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(failed ? 1 : 0);
