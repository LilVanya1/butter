import type { ContractBidInput } from './contracts';
import type { DesignSpec } from './design';
import type { TechCat } from './ids';
import type { Logo } from './logo';

/**
 * 0.0.2b: every player action as a serialisable command. The UI and the test bot go through
 * `dispatch(S, cmd)` (sim/commands.ts), which applies it and appends it to `S.log`.
 * Replaying `S.setup` + `S.log` reproduces the game bit for bit.
 */
export type Command =
  | { t: 'research'; cat: TechCat; id: string }
  | { t: 'rdBudget'; v: number }
  | { t: 'rqueue'; cat: TechCat; id: string }
  | { t: 'runqueue'; cat: TechCat; id: string }
  | { t: 'rmove'; cat: TechCat; id: string; d: number }
  | { t: 'rcancel'; cat: TechCat; id: string }
  | { t: 'staff'; v?: number; auto?: boolean }
  | { t: 'license'; cat: TechCat; id: string }
  | { t: 'design'; spec: DesignSpec }
  | { t: 'invest'; pid: number; v: number }
  | { t: 'cancel'; pid: number }
  | { t: 'price'; pid: number; v: number }
  | { t: 'lines'; pid: number; v: number }
  | { t: 'disc'; pid: number }
  | { t: 'resume'; pid: number }
  | { t: 'delete'; pid: number }
  | { t: 'campaign'; id: string }
  | { t: 'expand'; n: number; revision?: string }
  | { t: 'refit'; n: number; node: string; revision: string }
  | { t: 'sell'; n: number }
  | { t: 'loan'; v: number }
  | { t: 'repay'; v: number }
  | { t: 'refinance' }
  | { t: 'x86' }
  | { t: 'endless' }
  | { t: 'incident'; c: string }
  | { t: 'bidContract'; bid: ContractBidInput }
  | { t: 'abandonContract'; cid: number }
  | { t: 'contractLines'; cid: number; v: number }
  | { t: 'contractChip'; cid: number; productId: number }
  | { t: 'sdkBudget'; v: number }
  | { t: 'coopMdf'; on: boolean }
  | { t: 'newSocket'; name?: string }
  | { t: 'buildChipset'; sid: number }
  | { t: 'patchMicrocode'; pid: number }
  | { t: 'bizModel'; mode: 'idm' | 'fabless' | 'foundry' }
  | { t: 'sellAllFabs' }
  | { t: 'foundryPartner'; partner: 'tsmc_like' | 'umc_like' | 'glo_like' }
  | { t: 'orderFoundry'; n: number }
  | { t: 'leaseLines'; n: number }
  | { t: 'publishIp'; on: boolean }
  | { t: 'regulator'; c: string }
  | { t: 'series.create'; name: string; lineId?: number; template?: string; startN?: number; step?: number }
  | { t: 'series.rename'; id: number; name: string; retitleModels?: boolean }
  | { t: 'series.template'; id: number; template?: string; nextN?: number; step?: number; lineId?: number | null }
  | { t: 'series.archive'; id: number; archived: boolean }
  | { t: 'lineup.create'; name: string }
  | { t: 'lineup.rename'; id: number; name: string }
  | { t: 'brand.rename'; name: string }
  | { t: 'brand.logo'; logo: Logo }
  | { t: 'product.rename'; id: number; name: string }
  | { t:'tutorial'; action:'skip'|'next'|'reset' }
  | { t:'roadmap.remove'; id:number }
  | { t:'roadmap'; seriesId:number; date:number; name:string; node?:string; targetMhz?:number; note?:string }
  | { t:'grade';pid:number;freq:number;price:number }
  | { t:'schedule'; pid:number; day:number; price?:number; remove?:boolean }
  | { t:'portfolio'; ids:number[]; action:'margin'|'free'|'retire'|'watch'|'clear'; target?:number }
  | { t: 'product.moveSeries'; id: number; seriesId: number | null };

export type CommandType = Command['t'];
