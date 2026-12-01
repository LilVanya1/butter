import type { DesignEval, DesignSpec } from './design';
import type { Command } from './commands';
import type { NewsItem, SimEvent } from './events';
import type { DifficultyId, ProductStatus, SegmentId, TechCat } from './ids';

export interface Logo { shape: string; h: number; s: number; l: number }

export interface Company {
  name: string;
  founder: string;
  logo: Logo;
  cash: number;
  debt: number;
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
  heatLevel: number;
  incidents: number;
  rdCost: number;
  monthSold: number;
  invWarn: boolean;
  monthRev?: number;
  prodLines?: number;
  dayUnits?: number;
  segWant?: Record<string, number>;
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
  exited?: boolean;
}

export interface MonthBucket {
  income: { sales: number };
  expense: Record<string, number>;
}

export interface MonthRecord {
  y: number;
  m: number;
  income: number;
  expense: number;
  net: number;
  detail?: MonthBucket;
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
}

export interface LiveEvent { mult: Record<string, number>; until: number; i?: number; id?: string; x?: string }

export interface X86Suit { start: number; verdict: number; next: number; n?: number; done?: boolean }

export interface X86State {
  fired: string[];
  licensed: boolean;
  failed: string[];
  told: string[];
  route?: string | null;
  since?: number;
  share?: number;
  royalty?: number;
  suit?: X86Suit;
}

export interface Campaign { id: string; left: number; days: number; boost: number }

/** 0.0.3b: a pending «funny» incident waiting for the player's choice */
export interface Incident { id: 'fdiv' | 'leak'; pid: number; name: string; day: number; until: number; cost: number }

/** 0.0.3b: gags, quirks, incidents and achievements (see sim/fun). */
export interface FunState {
  seed: number;
  /** achievement id → day unlocked */
  ach: Record<string, number>;
  gags: number[];
  quirks: number[];
  quirkAt: number;
  ocAt: number;
  inc: Incident | null;
  incDone: string[];
  /** spent 30+ days in the red at some point */
  red: boolean;
}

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
  fab: { lines: number; used?: number };
  projects: Project[];
  products: Product[];
  rivals: Rival[];
  campaign: Campaign | null;
  month: MonthBucket;
  months: MonthRecord[];
  history: HistoryPoint[];
  shareHist: ShareRec[];
  stats: Stats;
  segStats: Record<string, Record<string, number>>;
  events: LiveEvent[];
  negDays: number;
  gameOver: GameOver | null;
  endless: boolean;
  news: NewsItem[];
  nextId: number;
  nextFlavour: number;
  lastShares: Record<string, Record<string, number>>;
  histRivals: boolean;
  x86?: X86State;
  fun?: FunState;
  taxLoss?: number;
  inventoryValue?: number;
  _events: SimEvent[];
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
  seed: number;
  difficulty: DifficultyId;
  histRivals: boolean;
  name: string;
  founder: string;
  logo: Logo;
  version: string;
}

export interface LogEntry {
  /** game day when the command was issued (before that day's step) */
  d: number;
  c: Command;
}
