import type { DesignSpec } from './design';

export type ContractKind = 'exclusive' | 'fixed' | 'cost_plus' | 'semi_custom' | 'second_source';
export type PkgClass = 'compact' | 'desktop' | 'server' | 'any';
export type TenderStatus = 'open' | 'awarded_player' | 'awarded_rival' | 'expired';
export type ActiveContractStatus = 'active' | 'completed' | 'breached' | 'abandoned';

export interface TenderReq {
  minPerf: number;
  maxPower: number;
  maxTemp: number;
  maxPrice: number;
  pkgClass?: PkgClass;
  needFpu?: boolean;
  needIgpu?: boolean;
  minCores?: number;
  /** T-28 (audit 058 #13): 'cisc' = 8086-family (x86) instruction set — IBM PC, PC/AT, Compaq, PC OEMs, Xbox, Intel Mac. */
  isa?: 'cisc';
}

export interface ClientDef {
  id: string;
  nameRu: string;
  nameEn: string;
  sector: 'pc' | 'console' | 'gov' | 'auto' | 'cloud' | 'consumer' | 'net' | 'hpc';
}

/** Historical tender template. The price ceiling is not stored here: it comes from the sourced reference price
 *  (`src/data/contract-prices.ts`, CPI-adjusted to 2026 $) when the tender opens. */
export interface HistTenderDef {
  id: string;
  clientId: string;
  kind: ContractKind;
  yearOpen: number;
  windowDays: number;
  devDays: number;
  durationDays: number;
  unitsTotal: number;
  req: Omit<TenderReq, 'maxPrice'>;
  costPlusMargin?: number;
  maxNreShare: number;
  secondSourceRival?: string;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
}

/** Sourced per-unit price for a historical deal (nominal dollars of `year`). */
export interface PriceRef {
  usd: number;
  year: number;
  /** Yearly price-down written into the supply agreement (LTA), share per year. */
  down?: number;
  /** True when no public per-unit figure exists and the number is an estimate from list prices / teardowns. */
  est?: boolean;
  src: string;
}

export interface Tender {
  id: number;
  templateId?: string;
  clientId: string;
  clientName: string;
  kind: ContractKind;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
  yearOpen: number;
  openDay: number;
  expiresDay: number;
  devDays: number;
  durationDays: number;
  unitsTotal: number;
  req: TenderReq;
  costPlusMargin?: number;
  maxNreShare: number;
  secondSourceRival?: string;
  /** Reference unit price (2026 $): the buyer's should-cost for this chip. Bids live in [0.6, 1] × ceiling band. */
  refPrice?: number;
  /** Yearly contractual price-down (share). */
  priceDown?: number;
  /** Cost-plus only: per-unit qualification / rad-hard screening cost, reimbursed at cost + fee. */
  qualCost?: number;
  status: TenderStatus;
  winnerName?: string;
  winnerChip?: string;
}

export interface RivalContractEntry {
  rivalId: string;
  chipName: string;
  endDay: number;
  cashDay: number;
  unitsDay: number;
}

export interface ContractBidInput {
  tenderId: number;
  targetType: 'product' | 'project' | 'new';
  targetId?: number;
  spec?: DesignSpec;
  unitPrice: number;
  nreShare: number;
  strictSla: boolean;
}

export interface ActiveContract {
  id: number;
  tenderId: number;
  templateId?: string;
  clientId: string;
  clientName: string;
  kind: ContractKind;
  titleRu: string;
  titleEn: string;
  req: TenderReq;
  signedDay: number;
  devDeadlineDay: number;
  endDay: number;
  durationDays: number;
  unitsTotal: number;
  unitsDelivered: number;
  unitPrice: number;
  costPlusMargin?: number;
  refPrice?: number;
  priceDown?: number;
  qualCost?: number;
  nreTotal: number;
  nrePaid: number;
  strictSla: boolean;
  productId?: number;
  projectId?: number;
  secondSourceRival?: string;
  secondSourceGranted?: boolean;
  lateDays: number;
  lines?: number;
  /** day the contract left the active list (completed, breached, abandoned) — the lines it pinned are re-dealt the next day */
  closedDay?: number;
  status: ActiveContractStatus;
}

export interface ClientState {
  id: string;
  name: string;
  rep: number;
  won: number;
  failed: number;
}

export interface ContractsState {
  clients: Record<string, ClientState>;
  tenders: Tender[];
  active: ActiveContract[];
  history: ActiveContract[];
  nextGenDay: number;
  firedHist: string[];
  nextId?: number;
  rivalActive?: RivalContractEntry[];
}
