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
