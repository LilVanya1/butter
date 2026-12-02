// 0.0.3b agent playtest harness: run scenarios from start, bot year, or save JSON; apply Commands; step N days;
// emit a compact JSON summary for quick diagnosis without writing throwaway scripts.
//   npm run probe -- --seed 12345 --diff normal --until 1985 --bot bot --step 30
//   npm run probe -- --save tests/fixtures/save-0.0.3b-incident-1990.json --cmd '{"t":"incident","c":"keychain"}'
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as CT from '../src/sim/index.ts';
import { SEGMENTS } from '../src/data/segments.ts';
import type { Command } from '../src/types/commands.ts';
import type { DifficultyId } from '../src/types/ids.ts';
import type { GameState } from '../src/types/state.ts';
import { makeBot, type BotMode } from './bot.ts';
import type { CmdResult } from '../src/sim/commands.ts';

export interface ProbeOptions {
  seed?: number;
  diff?: DifficultyId;
  hist?: boolean;
  savePath?: string;
  untilYear?: number;
  bot?: BotMode;
  cmds?: Command[];
  stepDays?: number;
  saveOut?: string;
}

export interface ProbeReport {
  date: string;
  year: number;
  day: number;
  seed: number;
  difficulty: DifficultyId;
  histRivals: boolean;
  cash: number;
  debt: number;
  brand: number;
  valuation: number;
  score: number;
  monthlyNet: number;
  gameOver: GameState['gameOver'];
  fab: { lines: number; capacity: number; used: number; waferSize: number; bestNode: string };
  rnd: { staff: number; target: number; auto: boolean; active: string[]; queue: string[]; royaltyRate: number };
  projects: { id: number; name: string; pct: number; waiting: boolean }[];
  products: { id: number; name: string; status: string; perf: number; price: number; stock: number; heat: number }[];
  overallShare: number;
  lastShares: Record<string, Record<string, number>>;
  activeRivals: { id: string; name: string; valuation: number; products: number }[];
  contracts: { tendersOpen: number; active: number; history: number };
  platform: { sockets: number; toolchainMult: number; coopMdf: boolean };
  foundry: { bizModel: string; partner: string; quotaLines: number; leasedOutLines: number; ipPublished: boolean; ipRevenueTotal: number };
  reg: { monthsOver70: number; antitrustFired: number; patentFired: number; active: string | null };
  fun: { achCount: number; incident: string | null };
  cmdResults: CmdResult[];
  replayMatch: boolean | null;
}

export function runProbe(opts: ProbeOptions = {}): { S: GameState; report: ProbeReport } {
  const S: GameState = opts.savePath
    ? CT.deserialize(readFileSync(resolve(opts.savePath), 'utf8'))
    : CT.newGame({
        difficulty: opts.diff || 'normal',
        seed: opts.seed ?? 12345,
        histRivals: opts.hist ?? true,
        name: 'ProbeCo',
        founder: 'Agent',
      });

  if (opts.untilYear && opts.untilYear > CT.gameYear(S)) {
    const act = makeBot(S, opts.bot || 'bot');
    while (!S.gameOver && CT.gameYear(S) < opts.untilYear) {
      if (S.day % 30 === 1) act();
      CT.step(S, 1);
    }
  }

  const cmdResults: CmdResult[] = [];
  for (const cmd of opts.cmds || []) cmdResults.push(CT.dispatch(S, cmd));
  if (opts.stepDays && opts.stepDays > 0) CT.step(S, opts.stepDays);
  if (opts.saveOut) writeFileSync(resolve(opts.saveOut), CT.serialize(S));

  let overallShare = 0;
  for (const seg of SEGMENTS) overallShare += ((S.lastShares[seg.id] || {}).you || 0) * seg.share;

  let replayMatch: boolean | null = null;
  if (CT.canReplay(S)) {
    const R = CT.replay(S.setup!, S.log || [], S.day);
    replayMatch = JSON.stringify(JSON.parse(CT.serialize(R)).state) === JSON.stringify(JSON.parse(CT.serialize(S)).state);
  }

  const report: ProbeReport = {
    date: CT.fmtDate(S.day),
    year: CT.gameYear(S),
    day: S.day,
    seed: S.setup?.seed ?? 0,
    difficulty: S.difficulty,
    histRivals: S.histRivals,
    cash: Math.round(S.company.cash),
    debt: Math.round(S.company.debt),
    brand: +S.company.brand.toFixed(1),
    valuation: Math.round(CT.valuation(S)),
    score: CT.score(S),
    monthlyNet: Math.round(CT.monthlyNet(S)),
    gameOver: S.gameOver,
    fab: {
      lines: S.fab.lines,
      capacity: CT.capacity(S),
      used: +(S.fab.used || 0).toFixed(2),
      waferSize: CT.waferSize(S),
      bestNode: CT.bestNode(S).id,
    },
    rnd: {
      staff: Math.round(S.rnd?.staff || 0),
      target: Math.round(S.rnd?.target || 0),
      auto: S.rnd?.auto !== false,
      active: S.researching.map((j) => `${j.cat}:${j.id}`),
      queue: (S.rnd?.queue || []).map((q) => `${q.cat}:${q.id}`),
      royaltyRate: +CT.royaltyRate(S).toFixed(4),
    },
    projects: S.projects.map((p) => ({
      id: p.id, name: p.name, pct: Math.floor((p.progress / p.days) * 100), waiting: !!p.waiting,
    })),
    products: S.products.map((p) => ({
      id: p.id, name: p.name, status: p.status, perf: +p.perf.toFixed(2), price: p.price, stock: Math.round(p.stock), heat: p.heatLevel,
    })),
    overallShare: +overallShare.toFixed(4),
    lastShares: S.lastShares,
    activeRivals: S.rivals
      .filter(CT.rivalActive)
      .map((r) => ({ id: r.id, name: r.name, valuation: Math.round(CT.rivalValuation(S, r)), products: r.products.length }))
      .sort((a, b) => b.valuation - a.valuation)
      .slice(0, 8),
    contracts: {
      tendersOpen: (S.contracts?.tenders || []).filter((t) => t.status === 'open').length,
      active: (S.contracts?.active || []).length,
      history: (S.contracts?.history || []).length,
    },
    platform: {
      sockets: (S.platform?.sockets || []).length,
      toolchainMult: +CT.toolchainMult(S).toFixed(3),
      coopMdf: !!S.platform?.coopMdf,
    },
    foundry: {
      bizModel: S.foundry?.bizModel || 'idm',
      partner: S.foundry?.foundryPartner || 'tsmc_like',
      quotaLines: S.foundry?.quotaLines || 0,
      leasedOutLines: S.foundry?.leasedOutLines || 0,
      ipPublished: !!S.foundry?.ipPublished,
      ipRevenueTotal: Math.round(S.foundry?.ipRevenueTotal || 0),
    },
    reg: {
      monthsOver70: S.reg?.monthsOver70 || 0,
      antitrustFired: S.reg?.antitrustFired || 0,
      patentFired: S.reg?.patentFired || 0,
      active: S.reg?.active?.id || null,
    },
    fun: { achCount: Object.keys(S.fun?.ach || {}).length, incident: S.fun?.inc?.id || null },
    cmdResults,
    replayMatch,
  };
  return { S, report };
}

function parseArgs(argv: string[]): ProbeOptions {
  const opts: ProbeOptions = { cmds: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--seed') opts.seed = Number(next());
    else if (a === '--diff') opts.diff = next() as DifficultyId;
    else if (a === '--hist') opts.hist = next() !== 'false';
    else if (a === '--save') opts.savePath = next();
    else if (a === '--until') opts.untilYear = Number(next());
    else if (a === '--bot') opts.bot = next() as BotMode;
    else if (a === '--step') opts.stepDays = Number(next());
    else if (a === '--save-out') opts.saveOut = next();
    else if (a === '--cmd') opts.cmds!.push(JSON.parse(next()) as Command);
    else if (a === '--cmds') opts.cmds!.push(...(JSON.parse(next()) as Command[]));
    else if (a === '--cmds-file') opts.cmds!.push(...(JSON.parse(readFileSync(resolve(next()), 'utf8')) as Command[]));
  }
  return opts;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { report } = runProbe(parseArgs(process.argv.slice(2)));
  console.log(JSON.stringify(report, null, 2));
}
