export interface X86Event {
  id: string;
  y: number;
  m: number;
  d?: number;
  lvl: number;
  dem?: Record<string, number>;
  days?: number;
  replaces?: number;
  joins?: string;
}

export interface X86Route {
  id: string;
  from: number;
  to: number;
  fee: number;
  royalty: number;
  share: number;
  needs?: string;
  legalM?: number;
}
