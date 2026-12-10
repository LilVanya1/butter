export const TAX_RATE = 0.22;
export const HEAT = {"l1":90,"l2":105,"l3":120} as const;
export const WAFERS_PER_LINE_MONTH = 60;
export const D0_TAU = 2.5;
export const WAFER_COST_SHARE = 0.45;
export const SCRIBE_MM = 0.1;
export const TEST_SHARE = 0.2;
export const OVERHEAD_BASE = 2000000;
export const OVERHEAD_SHARE = 0.05;
export const L1_STEPS = [0,0.25,0.5,1,2,4,8,16,32,64,128,256] as const;
export const L2_STEPS = [0,64,128,256,512,1024,2048,4096,8192] as const;
export const L3_STEPS = [0,1024,2048,4096,8192,16384,32768,65536,131072,262144] as const;
export const L2_MIN_NODE = 5;
export const L3_MIN_NODE = 12;
export const HIST_KEEP = 4;
export const EMB_STICK = 1.8;
// Design cost on a node stays full for 5 years after its debut, then halves every 8 years (tools/IP mature), floor 25%.
export const DESIGN_GRACE = 5;
export const DESIGN_HALF_LIFE = 8;

// 0.0.2b: длительность разработки нового ядра «флагманского» размера (дни), по году старта проекта.
// Сложность масштабирует срок как (транзисторы / типичные для эпохи на этом узле)^0.3 (0.45…1.15).
// Ориентиры (старт → выпуск):
//  4004: апрель 1970 → ноябрь 1971 (~18 мес. вместе с набором MCS-4; сам кристалл ~9 мес.) — https://en.wikipedia.org/wiki/Intel_4004
//  8086: май 1976 → июнь 1978 (~2 года) — https://en.wikipedia.org/wiki/Intel_8086
//  80386: 1982 → октябрь 1985 (~3,5 года) — https://en.wikipedia.org/wiki/I386 ; MPR, «The 386 at 25» (2010)
//  Pentium (P5): 1989 → март 1993 (~4 года) — https://en.wikipedia.org/wiki/P5_(microarchitecture)
//  Pentium Pro (P6): 1990 → ноябрь 1995 (~4,5–5 лет) — R. Colwell, «The Pentium Chronicles» (2006)
//  современное большое ядро: 3–4 года (Zen: 2012 → 2017; Zen 2 → Zen 3 ~ 2–3 года с перекрытием команд).
export const DESIGN_DAYS: [number, number][] = [
  [1971, 270], [1975, 420], [1978, 620], [1982, 1150], [1986, 1300], [1993, 1400], [2000, 1350], [2010, 1150], [2030, 1100],
];
// Производная модель (то же ядро: урезанная/разогнанная/перенос на новый узел, как 386SX, 486DX2, Celeron):
// срок ×0.45, стоимость ×0.5.
export const DERIV_DAYS = 0.45;
export const DERIV_COST = 0.5;
// Кранч: инвестиции ×3 сокращают срок максимум на 30 % (закон Брукса), ×0.25 замедляют вчетверо.
export const CRUNCH_MAX = 1 / 0.7;
export const PROJECT_SLOTS = 4;
export const RESEARCH_SLOTS = 4;

// 0.0.2b: L2 вне кристалла. До 180 нм L2 стоял на плате (386/486, Pentium) или в картридже/корпусе
// (Pentium Pro MCM 1995, Pentium II SECC 1997, на половине частоты ядра). На кристалл L2 переехал с
// Coppermine (180 нм, 1999) и K6-III (250 нм, 1999). Вне кристалла: не занимает площадь, работает на 60 %
// (латентность платы / половинная частота), но каждая КБ — отдельные микросхемы SRAM.
// https://en.wikipedia.org/wiki/Pentium_II , https://en.wikipedia.org/wiki/Pentium_III#Coppermine
export const L2_ONDIE_NODE = 11;
export const L2_EXT_EFF = 0.6;
// Цена кэш-SRAM, $ 2026 за КБ (оценка по прайсам, номинал × CPI): 2K×8 ~$5 (1984) ≈ $8/КБ; 8K×8 25 нс ~$8 (1988) ≈ $2,7/КБ;
// 32K×8 20 нс ~$12 (1991) ≈ $1/КБ; модуль 256 КБ PB-SRAM ~$30 (1996) ≈ $0,25/КБ.
/**
 * 0.0.2b: cores that everyday software can keep busy (desktop/server mix). Beyond it extra cores add half,
 * beyond twice it a quarter — the same rule as memory feeding (sim/design/eval.ts).
 * Sources: Windows XP brings SMP to home PCs (2001); first desktop dual-cores Athlon 64 X2 / Pentium D (2005);
 * Core 2 Quad (2007); games and browsers scale to 4–8 threads by ~2010–2015 (Steam HW survey: 4 cores mainstream 2015),
 * 8–16 by 2020 (Ryzen 3000/5000). Sun Niagara (8 cores, 90 nm, 2005) shows many small cores were buildable earlier,
 * but sold only to servers.
 */
export const SW_CORES: [number, number][] = [[1971, 1], [2000, 1.5], [2005, 2], [2007, 4], [2012, 6], [2017, 8], [2020, 16], [2030, 48]];
export const SRAM_KB_COST: [number, number][] = [[1984, 8], [1988, 2.7], [1991, 1], [1996, 0.25], [2000, 0.12], [2030, 0.03]];

/**
 * T-28 (audit 058 #12): the smallest core that still runs the era's mainstream instruction set natively.
 * 1971–1974: a 4-bit CPU, Intel 4004 = 2,300 transistors. From the 8080 (Apr 1974) software is 8-bit; the leanest
 * complete 8-bit CPU is the MOS 6502 (1975) with 3,510 transistors. A smaller core has to split operations into
 * several steps (serial ALU, narrow datapath): its MIPS scale linearly with the transistor shortfall.
 * Sources: Intel 4004 datasheet (2,300 Tr); Visual 6502 project, die shot (3,510 Tr); see REALISM.md §15.
 */
export const CORE_MIN_T: readonly (readonly [number, number])[] = [[1971, 2300], [1974.3, 3500]];
export function coreMinT(yf: number): number {
  let v = CORE_MIN_T[0][1];
  for (const [y, t] of CORE_MIN_T) if (yf >= y) v = t;
  return v;
}
