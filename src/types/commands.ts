import type { ContractBidInput } from './contracts';
import type { DesignSpec } from './design';
import type { TechCat } from './ids';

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
  | { t: 'expand'; n: number }
  | { t: 'sell'; n: number }
  | { t: 'loan'; v: number }
  | { t: 'repay'; v: number }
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
  | { t: 'regulator'; c: string };

export type CommandType = Command['t'];
