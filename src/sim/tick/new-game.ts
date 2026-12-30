import { fxAdd, isFounderId } from '../founder';
import { achInit } from '../achievements';
import { initContracts } from '../contracts/init';
import { initFoundry } from '../foundry/actions';
import { initPlatform } from '../platform/actions';
import { initRegulators } from '../regulators/actions';
import { START_STAFF } from '../../data/research';
import { HIST_COMPANIES } from '../../data/history/companies';
import { VERSION } from '../../data/meta';
import { RIVALS } from '../../data/rivals';
import { DIFFICULTY } from '../../data/difficulty';
import type { DifficultyId } from '../../types/ids';
import type { GameState, Logo } from '../../types/state';
import { x86Init } from '../x86/bonus';
import { initRival } from '../rivals/init';
import { news } from './news';
import { newMonth, snapshot } from './month';

export interface NewGameOpt {
  economy?: 1 | 2;
  rivalCosts?: boolean;
  marketRules?: 1 | 2;
  difficulty?: DifficultyId;
  seed?: number;
  name?: string;
  founder?: string;
  logo?: Logo;
  trait?: string;
  dynamicMarket?: boolean;
  histRivals?: boolean;
}

export function newGame(opt: NewGameOpt = {}): GameState {
  const d = DIFFICULTY[opt.difficulty || 'normal'] || DIFFICULTY.normal;
  const seed = ((opt.seed ?? 0) >>> 0) || ((Math.random() * 4294967296) >>> 0);
  const S = {
    version: VERSION,
    rng: seed,
    day: 0,
    difficulty: opt.difficulty || 'normal',
    company: {
      name: opt.name || 'Silicon Star',
      founder: opt.founder || 'Founder',
      logo: opt.logo || { shape: 'hexagon', h: 200, s: 70, l: 55 },
      cash: d.cash, debt: 0, brand: d.brand, rdBudget: 0,
    },
    researched: { node: { '10um': true }, trans: { PMOS: true }, pkg: { DIP: true }, arch: {}, mem: { async: true }, feat: {}, proc: {} },
    researching: [],
    rnd: { staff: START_STAFF, target: START_STAFF, queue: [], done: {}, royalties: [], auto: true },
    fab: { lines: d.lines },
    projects: [],
    products: [],
    series: [],
    lineups: [],
    rivals: [],
    campaign: null,
    month: newMonth(),
    months: [],
    history: [],
    shareHist: [],
    stats: { cpusDeveloped: 0, cpusSold: 0, totalRevenue: 0, peakCash: d.cash, researchSpent: 0 },
    segStats: {},
    events: [],
    negDays: 0,
    gameOver: null,
    endless: false,
    news: [],
    nextId: 1,
    nextFlavour: 40,
    lastShares: {},
    histRivals: false,
    _events: [],
  } as GameState;
  if (isFounderId(opt.trait) && opt.trait !== 'classic') {
    S.company.trait = opt.trait;
    S.company.cash += fxAdd(S, 'cash0'); // before any ledger exists
    S.company.brand = Math.max(0, S.company.brand + fxAdd(S, 'brand0'));
    S.fab.lines += fxAdd(S, 'lines0');
    S.stats.peakCash = S.company.cash;
  }
  S.histRivals = opt.histRivals !== false && !!HIST_COMPANIES;
  S.realtimeFrom = 0;
  S.fun = achInit();
  initContracts(S);
  initPlatform(S);
  initFoundry(S);
  initRegulators(S);
  S.setup = { ...(opt.dynamicMarket ? { dynamicMarket: true } : {}), seed, difficulty: S.difficulty, histRivals: S.histRivals, name: S.company.name, founder: S.company.founder, trait: S.company.trait, logo: { ...S.company.logo }, version: VERSION };
  if (opt.economy !== 1) S.setup.economy = 2;
  if (S.setup.economy === 2 && opt.dynamicMarket && opt.rivalCosts !== false) S.setup.rivalCosts = true;
  if (S.setup.rivalCosts && opt.marketRules !== 1) S.setup.marketRules = 2;
  S.log = [];
  if (S.histRivals) x86Init(S);
  if (S.histRivals) HIST_COMPANIES.forEach((c) => { S.rivals.push(initRival(S, Object.assign({ hist: true, lag: 0.3, prefix: '' }, c))); });
  else RIVALS.forEach((r) => { S.rivals.push(initRival(S, r)); });
  if (S.setup.rivalCosts) for (const r of S.rivals) r.retainedPeak = r.cash;
  news(S, 'founded', { name: S.company.name, founder: S.company.founder }, 'good');
  news(S, 'tip_start', {}, 'tip');
  snapshot(S);
  return S;
}
