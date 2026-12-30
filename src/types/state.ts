import type { ContractsState } from './contracts';
import type { FoundryState, PlatformState, RegulatorState } from './platform';
import type { DesignEval, DesignSpec } from './design';
import type { Logo } from './logo';
import type { Command } from './commands';
import type { FunState, Incident, X86State, X86Suit } from './extras';
import type { NewsItem, SimEvent } from './events';
import type { DifficultyId, ProductStatus, SegmentId, TechCat } from './ids';
import type { SatParts, SatState } from './satisfaction';
import type { LifecycleStage, Lineup, PricePlanPoint, Series, SeriesPlanItem } from './series';

export type { FunState, Incident, X86State, X86Suit };
export type { LifecycleStage, Lineup, PricePlanPoint, Series, SeriesPlanItem };

export type { Logo };

export interface Company {
  name: string;
  founder: string;
  logo: Logo;
  /** 0.0.5b founder archetype id; absent in older saves = classic */
  trait?: string;
  cash: number;
  debt: number;
  reliefStart?: number;
  brand: number;
  rdBudget: number;
}

export interface ResearchJob {
  cat: TechCat;
  id: string;
  /** progress in nominal staffed days */
  progress: number;
  /** planned duration (ahead/late multipliers applied) */
  days: number;
  /** 0.0.3b: nominal team (engineers) for full speed; labour = nominal × days/365 engineer-years */
  nominal?: number;
  /** 0.0.3b: equipment / masks / pilot line, paid with progress (2026 $), and what has been paid so far */
  mat?: number;
  matSpent?: number;
  /** 0.0.3b: years ahead of history at start (penalties applied) and the hidden schedule-risk factor */
  ahead?: number;
  risk?: number;
  started?: number;
  delayed?: boolean;
  /** started in a pre-0.0.3b save: already paid for, runs at the old fixed speed without engineers */
  legacy?: boolean;
}

/** 0.0.3b: R&D organisation — engineers, the research queue, completion dates and licence royalties. */
export interface RndState {
  staff: number;
  target: number;
  queue: { cat: TechCat; id: string }[];
  /** 'cat:id' → day the tech was completed (or licensed) */
  done: Record<string, number>;
  /** 0.0.3b: 'cat:id' → day the (last) research run started, for the chronology view */
  started?: Record<string, number>;
  royalties: { key: string; pct: number; until: number; from: string }[];
  /** auto staffing: hire for nominal teams, surplus leaves by attrition */
  auto?: boolean;
  /** T-28: day the research queue was last held back by the budget guard (news rate limit) */
  heldDay?: number;
}

export interface Project {
  id: number;
  name: string;
  brand: string;
  spec: DesignSpec;
  est: DesignEval;
  progress: number;
  days: number;
  invest: number;
  spent: number;
  baseDaily: number;
  started: number;
  /** 0.0.2b: finished, waiting for its process node to come out of research */
  waiting?: boolean;
  /** 0.0.4b: contract id when designed exclusively / dedicated for a contract */
  contractId?: number;
  /** 0.0.6b: series metadata */
  seriesId?: number;
  modelNo?: number;
  variantSuffix?: string;
  rev?: string;
}

export interface Product {
  id: number;
  name: string;
  brand: string;
  spec: DesignSpec;
  perf: number;
  power: number;
  temp: number;
  ipc: number;
  transistors: number;
  yield: number;
  unitCost: number;
  dpw: number;
  waferCost: number;
  atp: number;
  price: number;
  lines: number;
  status: ProductStatus;
  stock: number;
  launch: number;
  sold: number;
  revenue: number;
  profit: number;
  pop: number;
  rep: number;
  avgSales: number;
  noSaleDays: number;
  seg: Record<string, number>;
  peakShare: number;
  /** T-28 (audit 058 #19): months on sale with ≥ 40 % of its best segment («Legendary» needs two years of it) */
  domMonths?: number;
  heatLevel: number;
  incidents: number;
  rdCost: number;
  monthSold: number;
  invWarn: boolean;
  monthRev?: number;
  prodLines?: number;
  dayUnits?: number;
  segWant?: Record<string, number>;
  contractId?: number;
  /** After an exclusive/semi-custom deal ends, leftover stock stays off the shelf until the player releases it. */
  retailHold?: boolean;
  /** T-28: the chip was on retail sale when an exclusive deal took it; it returns to the shelf when unbound. */
  wasRetail?: boolean;
  /** 0.0.5b: listLow = OEM list price (retail low, rises ≤ 1 %/day); sat = user satisfaction (sim/market/satisfaction.ts) */
  listLow?: number; sat?: number; satSeg?: string; satParts?: SatParts;
  /** 0.0.6b: series, revision, speed grade, and planned lifecycle actions */
  seriesId?: number;
  modelNo?: number;
  variantSuffix?: string;
  rev?: string;
  formerNames?: string[];
  launchRep?: number;
  gradeOf?: number;
  pricePlan?: PricePlanPoint[];
  marginTarget?: number;
  retireOnDecline?: boolean;
  eolPlan?: number;
  monthlyUnits?: number[];
  eolWarned?: boolean;
}

export interface RivalProduct {
  name: string;
  seg: Record<string, number>;
  mainSeg: SegmentId;
  perf: number;
  price: number;
  unitCost: number;
  fullCost: number;
  power: number;
  temp: number;
  launch: number;
  sold: number;
  node: string;
  hist?: number;
  launchPrice?: number;
}

export interface Rival {
  response?: 'price' | 'research' | 'reserve';
  responseUntil?: number;
  id: string;
  name: string;
  color: string;
  focus: SegmentId;
  style: string;
  lag: number;
  prefix: string;
  cash: number;
  brand: number;
  products: RivalProduct[];
  capacity: number;
  util: number;
  monthRev: number;
  monthUnits: number;
  rev12: number[];
  /** Highest retained cash net of borrowing, after development and tax. */
  retainedPeak?: number;
  lastNetCash?: number;
  profit12?: number[];
  model: number;
  nextLaunch: number;
  lastLaunch: number;
  adBoost: number;
  adLeft: number;
  dead: boolean;
  nodeIdx: number;
  hist?: boolean;
  entered?: boolean;
  enter?: number;
  exit?: number;
  why?: string;
  by?: string;
  capShare?: number;
  next?: string;
  chipPtr?: number;
  delay?: number;
  logo?: Logo;
  full?: string;
  backed?: boolean;
  brandBase?: number;
  genN?: number;
  prefixName?: string;
  opexU?: number;
  dieRef?: number;
  /** T-28 (audit 058 #14): drawn bank credit line (USD). */
  debt?: number;
  exited?: boolean;
}

export interface MonthBucket {
  income: { sales: number; foundry?: number; ip?: number };
  direct?: number;
  expense: Record<string, number>;
}

export interface MonthRecord {
  /** 0.0.5b: revenue from direct contract deliveries (carries less sales overhead) */
  direct?: number;
  y: number;
  m: number;
  income: number;
  expense: number;
  net: number;
  detail?: MonthBucket;
  expenseTotals?: Record<string, number>;
}

export interface ShareRec { day: number; seg: Record<string, Record<string, number>> }

export interface HistoryPoint {
  day: number;
  cash: number;
  val: number;
  rev: number;
  score: number;
  share: Record<string, number>;
  debt: number;
}

export interface Stats {
  cpusDeveloped: number;
  cpusSold: number;
  totalRevenue: number;
  peakCash: number;
  researchSpent: number;
  /** 0.0.5b: direct contract deliveries (units, revenue, gross profit) */
  contractUnits?: number;
  contractRevenue?: number;
  contractProfit?: number;
}

export interface LiveEvent { mult: Record<string, number>; until: number; i?: number; id?: string; x?: string }

export interface Campaign { id: string; left: number; days: number; boost: number }

export interface GameOver { reason: 'bankrupt' | 'end'; day: number; score: number; pos?: number }

export interface GameState {
  version: string;
  rng: number;
  day: number;
  difficulty: DifficultyId;
  company: Company;
  researched: Record<TechCat, Record<string, boolean>>;
  researching: ResearchJob[];
  rnd?: RndState;
  fab: { lines: number; used?: number; refit?: { node: string; n: number; started: number; ready: number } };
  projects: Project[];
  products: Product[];
  museum?: Product[];
  rivals: Rival[];
  campaign: Campaign | null;
  month: MonthBucket;
  months: MonthRecord[];
  history: HistoryPoint[];
  shareHist: ShareRec[];
  sat?: SatState;
  stats: Stats;
  segStats: Record<string, Record<string, number>>;
  events: LiveEvent[];
  negDays: number;
  outflows?: { day: number; amounts: Record<string, number> }[];
  /** T-28: day of the last low-runway alert (cash under one month of burn), so it fires once per slide. */
  lowCashDay?: number;
  /** T-28: early-era goals, id → day met or -1 when missed (data/goals.ts) */
  goals?: Record<string, number>;
  /** 0.0.6b: product hierarchy, planned series roadmap, tutorial progress */
  series?: Series[];
  lineups?: Lineup[];
  brandName?: string;
  seriesPlan?: SeriesPlanItem[];
  tutorial?: { step: number; skipped?: boolean; done?: boolean };
  gameOver: GameOver | null;
  endless: boolean;
  news: NewsItem[];
  nextId: number;
  nextFlavour: number;
  lastShares: Record<string, Record<string, number>>;
  histRivals: boolean;
  x86?: X86State;
  fun?: FunState;
  contracts?: ContractsState;
  platform?: PlatformState;
  foundry?: FoundryState;
  reg?: RegulatorState;
  taxLoss?: number;
  inventoryValue?: number;
  _events: SimEvent[];
  /** test-only cash journal (not saved): [category, signed amount] */
  _ledger?: [string, number][];
  _legacy?: string;
  /** 0.0.2b: day from which realistic design schedules apply (0 for new games, load day for migrated saves). */
  realtimeFrom?: number;
  /** 0.0.2b: how the game was created — with `log` this replays the whole game (see sim/commands.ts). */
  setup?: GameSetup;
  /** 0.0.2b: every player action, in order (event sourcing). */
  log?: LogEntry[];
  /** 0.0.2b: day the log starts (> 0 for saves migrated from 0.0.1b — not replayable from the start). */
  logFrom?: number;
}

export interface GameSetup {
  /** Absent in pre-0.1 economies. Preserve their order and allocation rules on replay. */
  economy?: 2;
  rivalCosts?: true;
  /** Absent in older dynamic campaigns. Their launch dates and automatic prices must replay unchanged. */
  marketRules?: 2;
  dynamicMarket?: boolean;
  seed: number;
  difficulty: DifficultyId;
  histRivals: boolean;
  name: string;
  founder: string;
  trait?: string;
  logo: Logo;
  version: string;
}

export interface LogEntry {
  /** game day when the command was issued (before that day's step) */
  d: number;
  c: Command;
}
