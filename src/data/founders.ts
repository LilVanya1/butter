// 0.0.5b founder archetypes. Every archetype trades something real; `classic` is the untouched reference.
// mul keys multiply (default 1), add keys add (default 0). Hooks live next to the formulas they modify (see sim/founder.ts).
export type FounderId = 'classic' | 'physicist' | 'architect' | 'fab_master' | 'ecosystem' | 'deal_shark' | 'perfectionist';

export interface FounderFx {
  /** research speed: process/transistor/package techs, architecture/memory/feature techs */
  resFab?: number; resDesign?: number;
  /** chip project speed, engineer pay, campaign price, brand gain per campaign */
  designSpeed?: number; salary?: number; campaignCost?: number; brandGain?: number;
  /** fab line purchase price, line running cost, credit limit */
  lineCost?: number; lineOpex?: number; loanLimit?: number;
  /** additive: starting cash ($), starting brand, extra start lines, daily interest rate, contract bid score */
  cash0?: number; brand0?: number; lines0?: number; rate?: number; bid?: number;
}

export const FOUNDERS: { id: FounderId; icon: string; fx: FounderFx }[] = [
  { id: 'classic', icon: 'layers', fx: {} },
  { id: 'physicist', icon: 'temp', fx: { resFab: 1.25, brand0: -8, campaignCost: 1.15 } },
  { id: 'architect', icon: 'design', fx: { resDesign: 1.15, designSpeed: 1.06, salary: 1.15, brandGain: 0.85 } },
  { id: 'fab_master', icon: 'factory', fx: { lines0: 1, lineOpex: 0.85, lineCost: 0.88, designSpeed: 0.94, cash0: -3e6 } },
  { id: 'ecosystem', icon: 'bolt', fx: { resDesign: 1.1, brandGain: 1.1, lineCost: 1.2, cash0: -2e6 } },
  { id: 'deal_shark', icon: 'contracts', fx: { brand0: 10, brandGain: 1.25, bid: 0.04, loanLimit: 1.15, rate: -0.00002, campaignCost: 1.1, salary: 1.05 } },
  { id: 'perfectionist', icon: 'bulb', fx: { brand0: 4, bid: 0.03, salary: 1.2, campaignCost: 1.2, lineOpex: 1.1 } },
];
