// 0.0.3b research model constants. Formulas: sim/research/model.ts; rationale and examples: REALISM.md §12.

/** Loaded cost of one R&D engineer per year, 2026 $ (BLS median electrical engineer ≈ $115k × 1.9 overhead). */
export const ENGINEER_SALARY = 220e3;
/** Share of a tech's listed cost that is engineering labour; the rest is equipment / masks / pilot line (paid as progress). */
export const LABOR_SHARE = 0.5;
/** Founding R&D team of a new company (engineers). */
export const START_STAFF = 10;
/** Hiring: staff grows toward the target by this share of the target per day (≈ 3 months to double), min 1/day. */
export const HIRE_RATE = 0.011;
/** Firing costs this many years of salary (severance) per engineer. */
export const SEVERANCE_YEARS = 0.25;
/** Lab equipment fund per engineer per month (rdBudget) for full productivity. */
export const EQUIP_PER_ENG_MONTH = 3000;
/** Productivity without / with a full equipment fund. */
export const EQUIP_MIN = 0.85;
export const EQUIP_MAX = 1.1;
/** Over-staffing a topic: speed = (staff / nominal)^OVER_EXP, at most OVER_CAP. Under-staffing is linear. */
export const OVER_EXP = 0.7;
export const OVER_CAP = 1.5;
/** Topics that can run at once (UI sanity; the real limit is staff). */
export const MAX_ACTIVE = 12;
/** Cash needed to start a topic: share of its total expected cost. */
export const START_CASH = 0.1;

/**
 * «Ahead of time» (Hearts of Iron IV style): starting a tech `a` years before its historical year H.
 * time ×(1 + 0.5a + 0.25a²), cost ×(1 + a)² × 1.25^a.
 *   a = 0.5 → time ×1.31, cost ×2.5;  a = 1 → ×1.75, ×5;  a = 2 → ×3, ×14;  a = 3 → ×4.75, ×31;  a = 5 → ×9.75, ×110.
 */
export function aheadTime(a: number): number { return a > 0 ? 1 + 0.5 * a + 0.25 * a * a : 1; }
export function aheadCost(a: number): number { return a > 0 ? Math.pow(1 + a, 2) * Math.pow(1.25, a) : 1; }
/**
 * «Late» (knowledge spillover: papers at IEDM/ISSCC, tool vendors, hired engineers): `b` years after H.
 * cost ×max(0.4, 1 − 0.12b), time ×max(0.6, 1 − 0.08b).  b = 1 → ×0.88 / ×0.92;  b = 3 → ×0.64 / ×0.76;  b = 5 → ×0.4 / ×0.6.
 */
export function lateCost(b: number): number { return b > 0 ? Math.max(0.4, 1 - 0.12 * b) : 1; }
export function lateTime(b: number): number { return b > 0 ? Math.max(0.6, 1 - 0.08 * b) : 1; }
/** Once a real chip with the tech has shipped (`ship`), «it is known to work»: cost ×0.85 more. */
export const KNOWN_BONUS = 0.85;

/** Schedule risk: duration × lognormal(σ), σ = 0.08 + 0.12·min(a, 4). Shown to the player as a p10–p90 range. */
export function riskSigma(a: number): number { return 0.08 + 0.12 * Math.min(Math.max(a, 0), 4); }

/** Maturity after completion: prototype < 0.5 y, pilot < 1.5 y, then volume. */
export const PROTO_YEARS = 0.5;
export const PILOT_YEARS = 1.5;
/** A design using an architecture / chip feature still in prototype or pilot takes this much longer per such tech (max 3). */
export const FIRST_USE_SLIP = 0.05;
/** A process used before its historical year has immature defect density: D0 × (1 + 0.6 · years early). */
export const PIONEER_D0 = 0.6;

/** Licensing (not for process nodes — that is the foundry route in a later version). */
export const LICENSE_FEE = 0.6;
export const LICENSE_ROYALTY = 0.015;
export const LICENSE_YEARS = 6;
/** A tech can be licensed this many years after its first real chip shipped. */
export const LICENSE_AFTER = 0.5;
/** Total licence royalties on revenue are capped. */
export const ROYALTY_CAP = 0.08;
/** Auto staffing: surplus engineers leave by attrition, this share per month (no severance). */
export const ATTRITION_MONTH = 0.2;
/**
 * Process licensing (like AMD licensing IBM's SOI/45 nm work, or a second-source fab deal): a node becomes licensable
 * later than other techs and costs more.
 */
export const LICENSE_NODE_AFTER = 1.5;
export const LICENSE_NODE_FEE = 0.75;
export const LICENSE_NODE_ROYALTY = 0.02;
/** T-28 budget guard: auto-hiring stops where the cash runway at last month's net would fall under this many months… */
export const RUNWAY_HIRE = 12;
/** …and below this runway the auto target shrinks (attrition, no severance). */
export const RUNWAY_SHRINK = 6;
/** A queued topic auto-starts only if the company keeps this many months of last month's expenses after paying for it. */
export const QUEUE_RESERVE_MONTHS = 3;
