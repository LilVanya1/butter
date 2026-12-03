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
}

export interface ClientDef {
  id: string;
  nameRu: string;
  nameEn: string;
  sector: 'pc' | 'console' | 'gov' | 'auto' | 'cloud';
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
  nreTotal: number;
  nrePaid: number;
  strictSla: boolean;
  productId?: number;
  projectId?: number;
  secondSourceRival?: string;
  secondSourceGranted?: boolean;
  lateDays: number;
  lines?: number;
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
