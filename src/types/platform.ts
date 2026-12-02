export type CoolingId = 'passive' | 'box' | 'tower';
export type BusGenId = 'isa' | 'pci' | 'pcie' | 'pcie5';

export interface CoolerDef {
  id: CoolingId;
  cost: number;
  rthMult: number;
  maxPow: number;
  silent: boolean;
  nameRu: string;
  nameEn: string;
}

export interface SocketDef {
  id: number;
  name: string;
  createdDay: number;
  maxMemIdx: number;
  maxTdp: number;
  bus: BusGenId;
  hasChipset: boolean;
  prodCount: number;
}

export interface PlatformState {
  sockets: SocketDef[];
  defaultSocketId: number;
  sdkBudget: number;
  sdkLevel: number;
  coopMdf: boolean;
  patchedIds: number[];
  secWaveFired: boolean;
  nextSocketId?: number;
}

export type BizModel = 'idm' | 'fabless' | 'foundry';
export type FoundryPartnerId = 'tsmc_like' | 'umc_like' | 'glo_like';

export interface FoundryState {
  bizModel: BizModel;
  foundryPartner: FoundryPartnerId;
  quotaLines: number;
  wsaUntilDay?: number;
  leasedOutLines: number;
  ipPublished: boolean;
  ipDeals: number;
  ipRevenueTotal: number;
  shortageMult?: number;
}
