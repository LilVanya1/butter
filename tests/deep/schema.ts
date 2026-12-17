// Zod schema for a saved game: the shape every save must have (extra fields allowed). Checked by the harness every
// year of a fuzzed game and by the old-save fixtures after migration.
import { z } from 'zod';

const fin = z.number().refine(Number.isFinite, 'not finite');
const nonneg = fin.refine((x) => x >= -1e-6, 'negative');
const id = z.number().int().nonnegative();

const product = z.looseObject({
  id, name: z.string(), brand: z.string(), spec: z.looseObject({ node: z.string(), trans: z.string(), pkg: z.string(), freq: fin, area: fin, cores: fin }),
  perf: nonneg, power: nonneg, temp: fin, yield: fin, unitCost: fin, dpw: nonneg, waferCost: nonneg, price: nonneg,
  lines: z.number().int().nonnegative(), status: z.enum(['sale', 'disc', 'recalled', 'contract']), stock: nonneg, launch: id,
  sold: nonneg, revenue: fin, profit: fin, avgSales: nonneg, noSaleDays: nonneg, seg: z.record(z.string(), fin), peakShare: fin,
  contractId: id.optional(), retailHold: z.boolean().optional(), wasRetail: z.boolean().optional(), listLow: nonneg.optional(),
  sat: fin.refine((x) => x >= 0 && x <= 100, 'sat out of 0..100').optional(), satSeg: z.enum(['high', 'mid', 'low', 'laptop', 'mobile']).optional(),
  seriesId: id.optional(), rev: z.string().optional(), formerNames: z.array(z.string()).optional(),
});
const project = z.looseObject({ id, name: z.string(), spec: z.looseObject({ node: z.string() }), progress: nonneg, days: fin, invest: fin, spent: nonneg, contractId: id.optional(), seriesId: id.optional() });
const contract = z.looseObject({
  id, clientId: z.string(), kind: z.enum(['fixed', 'cost_plus', 'exclusive', 'semi_custom', 'second_source']),
  signedDay: id, endDay: fin, durationDays: fin, unitsTotal: nonneg, unitsDelivered: nonneg, unitPrice: nonneg,
  refPrice: nonneg.optional(), priceDown: nonneg.optional(), qualCost: nonneg.optional(),
  status: z.enum(['active', 'completed', 'breached', 'abandoned']), productId: id.optional(), projectId: id.optional(), lines: z.number().int().nonnegative().optional(),
});
const rival = z.looseObject({ id: z.string(), name: z.string(), cash: fin, brand: fin, capacity: nonneg, dead: z.boolean(), products: z.array(z.looseObject({ name: z.string(), perf: nonneg, price: nonneg, sold: nonneg })) });

export const stateSchema = z.looseObject({
  version: z.string(), rng: fin, day: id, difficulty: z.enum(['easy', 'normal', 'hard']),
  company: z.looseObject({ name: z.string(), cash: fin, debt: nonneg, brand: fin, rdBudget: nonneg }),
  researched: z.record(z.string(), z.record(z.string(), z.boolean())),
  researching: z.array(z.looseObject({ cat: z.string(), id: z.string(), progress: nonneg, days: fin })),
  fab: z.looseObject({ lines: z.number().int().nonnegative() }),
  projects: z.array(project), products: z.array(product), rivals: z.array(rival),
  month: z.looseObject({ income: z.looseObject({ sales: fin }), expense: z.record(z.string(), fin) }),
  months: z.array(z.looseObject({ y: fin, m: fin, income: fin, expense: fin, net: fin })),
  history: z.array(z.looseObject({ day: id, cash: fin })),
  stats: z.looseObject({ cpusDeveloped: nonneg, cpusSold: nonneg, totalRevenue: fin }),
  negDays: nonneg, lowCashDay: z.number().optional(), goals: z.record(z.string(), z.number()).optional(), nextId: id, histRivals: z.boolean(), endless: z.boolean(),
  contracts: z.looseObject({ tenders: z.array(z.looseObject({ id, status: z.enum(['open', 'awarded_player', 'awarded_rival', 'expired']) })), active: z.array(contract), history: z.array(contract) }).optional(),
  sat: z.looseObject({ v: fin.optional(), hist: z.array(z.looseObject({ day: id, v: fin })) }).optional(),
  series: z.array(z.looseObject({ id, name: z.string(), template: z.string(), nextN: z.number().int().nonnegative(), step: z.number().int().positive(), founded: id, rep: fin })).optional(),
  lineups: z.array(z.looseObject({ id, name: z.string() })).optional(),
  brandName: z.string().optional(),
  log: z.array(z.looseObject({ d: id, c: z.looseObject({ t: z.string() }) })).optional(),
});
