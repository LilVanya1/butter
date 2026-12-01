/**
 * Огибающая производительности: самый быстрый серийный микропроцессор общего
 * назначения на каждый момент времени (1971–2030).
 *
 * Единицы — те же, что у HIST_MIPS_REF и fmtPerf: Dhrystone / Wikipedia MIPS
 * (для ранних чипов — заявленные IPS, не Dhrystone). Источник по умолчанию:
 * https://en.wikipedia.org/wiki/Instructions_per_second («CPU results»).
 *
 * Что не берём (иначе ранние годы ломаются, а рынок игры — про CPU, не DSP):
 *  - мейнфреймы и мини-компьютеры (S/370, VAX, Cray);
 *  - DSP и микроконтроллеры (TMS320, PIC, Fujitsu MB8843);
 *  - нейро/кластерные сборки;
 *  - HEDT/сервер на 32+ ядрах (Threadripper 3990X, 2,36M MIPS в 2020) —
 *    рынок в игре калиброван под объём ПК-процессоров, не под 64-ядерные.
 *
 * Имена — внутриигровые пародии (Intol, Pentagon, Kore, Ryzon, PowerPS…);
 * в `ref` — настоящее название. Прогноз 2026–2030 без конкретной модели.
 *
 * `frontier(yf)` — ступенька: держим рекорд, пока не выйдет более быстрый чип
 * (без логарифмической интерполяции, чтобы подсказка совпадала с чипом).
 */
export interface FrontierChip {
  y: number;
  m: number;
  yf: number;
  mips: number;
  name: string;
  nameEn?: string;
  ref: string;
  src: string;
}

type FrontierInput = Omit<FrontierChip, 'yf'>;

const RAW: FrontierInput[] = [
  // 4004 вышел в ноябре 1971-го, но игра стартует 1 января — это ориентир всего года.
  { y: 1971, m: 1, mips: 0.092, name: '4004', ref: 'Intel 4004', src: 'Wikipedia IPS: 0.092 MIPS @ 0.74 MHz, 1971. Commercial launch Nov 1971.' },
  { y: 1974, m: 4, mips: 0.290, name: '8080', ref: 'Intel 8080', src: 'Wikipedia IPS: 0.290 MIPS @ 2 MHz, 1974. Launch April 1974.' },
  { y: 1975, m: 9, mips: 0.430, name: '6502', ref: 'MOS 6502', src: 'Wikipedia IPS: 0.430 MIPS @ 1 MHz, 1975. Game chip MOZ 6502, Sep 1975.' },
  { y: 1976, m: 3, mips: 0.435, name: '8085', ref: 'Intel 8085', src: 'Wikipedia IPS: 0.435 MIPS @ 3 MHz, 1976. Launch March 1976.' },
  { y: 1977, m: 1, mips: 0.580, name: 'Z-80A', ref: 'Zilog Z80A', src: 'Wikipedia IPS: Z80A 0.580 MIPS @ 4 MHz, listed 1976; 4 MHz parts widely sold by 1977.' },
  { y: 1979, m: 9, mips: 1.400, name: '68000', ref: 'Motorola 68000', src: 'Wikipedia IPS: 1.400 MIPS @ 8 MHz, 1979. Introduced Sep 1979; early Z8000 in-game is 4 MHz (1.0 MIPS).' },
  { y: 1981, m: 6, mips: 2.5, name: 'Z-8000', ref: 'Zilog Z8001/Z8002B', src: 'Wikipedia IPS: 2.5 MIPS @ 10 MHz, 1981.' },
  { y: 1984, m: 6, mips: 4.848, name: '68020', ref: 'Motorola 68020', src: 'Wikipedia IPS: 4.848 MIPS @ 16 MHz, 1984. Game Motorala 68020, Jun 1984.' },
  { y: 1986, m: 1, mips: 8, name: 'MIPS R2000', ref: 'MIPS R2000', src: 'Wikipedia IPS: 8 / 9.8 MIPS @ 12.5 MHz, 1986/1988. First commercial MIPS MPU.' },
  { y: 1987, m: 7, mips: 10, name: 'SPARC MB86900', ref: 'Sun SPARC / Fujitsu MB86900', src: 'Wikipedia IPS: 10 MIPS @ 16.6 MHz, 1986; first Sun-4 systems 1987.' },
  { y: 1989, m: 2, mips: 25, name: 'Intol i860', ref: 'Intel i860', src: 'Wikipedia IPS: 25 MIPS @ 25 MHz, 1989. Introduced Feb 1989.' },
  { y: 1990, m: 1, mips: 27.5, name: '68040', ref: 'Motorola 68040', src: '1.1 IPC × 25 MHz (Wikipedia 68040 44 MIPS @ 40 MHz; initial 25 MHz parts, game Jan 1990).' },
  { y: 1991, m: 6, mips: 50, name: 'Intol i860', ref: 'Intel i860', src: 'Wikipedia IPS: 50 MIPS @ 50 MHz, 1991.' },
  { y: 1992, m: 11, mips: 86, name: 'Alpha 21064', ref: 'DEC Alpha 21064 (EV4)', src: 'Wikipedia IPS: 86 MIPS @ 150 MHz, 1992. First Alpha workstations late 1992.' },
  { y: 1993, m: 3, mips: 135, name: 'Alpha 21064A', ref: 'DEC Alpha 21064 (EV45)', src: 'Wikipedia IPS: 135 MIPS @ 200 MHz, 1993.' },
  { y: 1993, m: 6, mips: 157.7, name: 'PowerPS 601', ref: 'PowerPC 601', src: 'Wikipedia IPS: 157.7 MIPS @ 80 MHz, 1993. Game has a 66 MHz part; 80 MHz SKU used here.' },
  { y: 1994, m: 10, mips: 188, name: 'Pentagon 100', ref: 'Intel Pentium 100', src: 'Wikipedia IPS: 188 MIPS @ 100 MHz, 1994. P54C 100 MHz, Oct 1994.' },
  { y: 1995, m: 3, mips: 250, name: 'Pentagon 133', ref: 'Intel Pentium 133', src: 'Same 1.88 Dhrystone IPC as Wikipedia Pentium 100, × 133 MHz (P54C, Mar 1995).' },
  { y: 1995, m: 11, mips: 541, name: 'Pentagon Pro 200', ref: 'Intel Pentium Pro 200', src: 'Wikipedia IPS: 541 MIPS @ 200 MHz, 1996; game dates the 200 MHz part Nov 1995.' },
  { y: 1997, m: 5, mips: 900, name: 'Pentagon II 300', ref: 'Intel Pentium II 300', src: 'Game HIST_MIPS_REF 3.0 × 300 MHz (P6 family). May 1997.' },
  { y: 1998, m: 8, mips: 1350, name: 'Pentagon II 450', ref: 'Intel Pentium II 450', src: 'Same 3.0 IPC as in-game PII 300, × 450 MHz (Deschutes, Aug 1998).' },
  { y: 1999, m: 2, mips: 1700, name: 'Pentagon III 500', ref: 'Intel Pentium III 500 (Katmai)', src: 'Game HIST_MIPS_REF 3.4 × 500 MHz. Feb 1999.' },
  { y: 1999, m: 8, mips: 2054, name: 'Pentagon III 600', ref: 'Intel Pentium III 600', src: 'Wikipedia IPS: 2,054 MIPS @ 600 MHz, 1999.' },
  { y: 1999, m: 10, mips: 2492, name: 'Pentagon III 733', ref: 'Intel Pentium III 733 (Coppermine)', src: 'Game HIST_MIPS_REF 3.4 × 733 MHz. Oct 1999.' },
  { y: 2000, m: 6, mips: 3000, name: 'Athlone 1000', ref: 'AMD Athlon 1 GHz (Thunderbird)', src: 'Game HIST_MIPS_REF 3.0 × 1000 MHz. Jun 2000.' },
  { y: 2000, m: 10, mips: 3561, name: 'Athlone 1200', ref: 'AMD Athlon 1.2 GHz', src: 'Wikipedia IPS: 3,561 MIPS @ 1.2 GHz, 2000.' },
  { y: 2000, m: 11, mips: 4500, name: 'Pentagon 4 1.5', ref: 'Intel Pentium 4 1.5 GHz (Willamette)', src: 'Game HIST_MIPS_REF 3.0 × 1500 MHz (same IPC Wikipedia uses for P4 EE). Nov 2000.' },
  { y: 2002, m: 1, mips: 6600, name: 'Pentagon 4 2.2', ref: 'Intel Pentium 4 2.2 GHz (Northwood)', src: 'Game HIST_MIPS_REF 3.0 × 2200 MHz. Jan 2002.' },
  { y: 2003, m: 2, mips: 8885, name: 'Athlone XP 3000+', ref: 'AMD Athlon XP 3000+ (Barton)', src: 'Game HIST_MIPS_REF 4.1 × 2167 MHz. Feb 2003.' },
  { y: 2003, m: 11, mips: 9726, name: 'Pentagon 4 Extreme 3.2', ref: 'Intel Pentium 4 Extreme Edition 3.2 GHz', src: 'Wikipedia IPS: 9,726 MIPS @ 3.2 GHz, 2003. Nov 2003.' },
  { y: 2005, m: 5, mips: 17520, name: 'Athlone 64 X2 4800+', ref: 'AMD Athlon 64 X2 4800+', src: 'Game HIST_MIPS_REF 7.3 × 2400 MHz (dual-core Dhrystone, same IPC as Wikipedia X2 3800+). May 2005.' },
  { y: 2006, m: 7, mips: 27079, name: 'Kore 2 Extreme X6800', ref: 'Intel Core 2 Extreme X6800', src: 'Wikipedia IPS: 27,079 MIPS @ 2.93 GHz, 2006. Game chip Jul 2006.' },
  { y: 2006, m: 11, mips: 49161, name: 'Kore 2 Extreme QX6700', ref: 'Intel Core 2 Extreme QX6700', src: 'Wikipedia IPS: 49,161 MIPS @ 2.66 GHz (4-core), 2006. Nov 2006.' },
  { y: 2008, m: 3, mips: 59455, name: 'Kore 2 Extreme QX9770', ref: 'Intel Core 2 Extreme QX9770', src: 'Wikipedia IPS: 59,455 MIPS @ 3.2 GHz, 2008. March 2008.' },
  { y: 2008, m: 11, mips: 82300, name: 'Kore i7-920', ref: 'Intel Core i7-920', src: 'Wikipedia IPS: 82,300 MIPS @ 2.93 GHz, 2008. Nov 2008.' },
  { y: 2010, m: 3, mips: 147600, name: 'Kore i7-980X', ref: 'Intel Core i7-980X', src: 'Wikipedia IPS: 147,600 MIPS @ 3.33 GHz (6-core), 2010. Gulftown, Mar 2010.' },
  { y: 2011, m: 11, mips: 176170, name: 'Kore i7-3960X', ref: 'Intel Core i7-3960X', src: 'Wikipedia IPS: 176,170 MIPS @ 3.3 GHz (6-core), 2011. Sandy Bridge-E, Nov 2011.' },
  { y: 2014, m: 8, mips: 298190, name: 'Kore i7-5960X', ref: 'Intel Core i7-5960X', src: 'Wikipedia IPS: 298,190 MIPS @ 3.5 GHz (8-core), 2014. Game chip Aug 2014.' },
  { y: 2016, m: 5, mips: 320440, name: 'Kore i7-6950X', ref: 'Intel Core i7-6950X', src: 'Wikipedia IPS: 320,440 MIPS @ 3.5 GHz (10-core), 2016. Game chip May 2016.' },
  { y: 2018, m: 10, mips: 412090, name: 'Kore i9-9900K', ref: 'Intel Core i9-9900K', src: 'Wikipedia IPS: 412,090 MIPS @ 4.7 GHz, 2018. Game chip Oct 2018.' },
  { y: 2019, m: 11, mips: 749070, name: 'Ryzon 9 3950X', ref: 'AMD Ryzen 9 3950X', src: 'Wikipedia IPS: 749,070 MIPS @ 4.6 GHz (16-core), 2019. Game chip Nov 2019.' },
  // Дальше у Wikipedia нет Dhrystone для 16-ядерных флагманов; оценка от 3950X и прироста в многопотоке (Cinebench и обзоры).
  { y: 2020, m: 11, mips: 880000, name: 'Ryzon 9 5950X', ref: 'AMD Ryzen 9 5950X', src: 'Estimate: 3950X 749k × ~1.17 (Zen 3 multi-thread, ~+14–20% vs 3950X). Game chip Nov 2020. Not a Wikipedia Dhrystone row.' },
  { y: 2022, m: 9, mips: 1150000, name: 'Ryzon 9 7950X', ref: 'AMD Ryzen 9 7950X', src: 'Estimate: 5950X × ~1.30 (Zen 4, Cinebench R23 ~+30%). Game chip Sep 2022.' },
  { y: 2024, m: 8, mips: 1330000, name: 'Ryzon 9 9950X', ref: 'AMD Ryzen 9 9950X', src: 'Estimate: 7950X × ~1.16 (Zen 5 multi-thread). Game chip Aug 2024.' },
  { y: 2025, m: 3, mips: 1400000, name: 'Ryzon 9 9950X3D', ref: 'AMD Ryzen 9 9950X3D', src: 'Modest multi-thread bump over 9950X (~+5%). Game chip Mar 2025.' },
  { y: 2026, m: 1, mips: 1510000, name: 'прогноз', nameEn: 'forecast', ref: '16-core desktop flagship (forecast)', src: 'Conservative ~8%/year from 2025; no named product.' },
  { y: 2028, m: 1, mips: 1760000, name: 'прогноз', nameEn: 'forecast', ref: '16-core desktop flagship (forecast)', src: 'Conservative ~8%/year continuation.' },
  { y: 2030, m: 1, mips: 2100000, name: 'прогноз', nameEn: 'forecast', ref: '16-core desktop flagship (forecast)', src: 'Conservative end-of-horizon; below the old 2.5M extrapolation.' },
];

export const FRONTIER_CHIPS: FrontierChip[] = RAW.map((c) => ({
  ...c,
  yf: c.y + (c.m - 1) / 12,
}));

/** Точки [год, MIPS] для справки и тестов. Игра берёт ступеньку, не интерполяцию. */
export const FRONTIER: [number, number][] = FRONTIER_CHIPS.map((c) => [c.yf, c.mips]);

export function frontierChipAt(yf: number): FrontierChip {
  let best = FRONTIER_CHIPS[0];
  for (const c of FRONTIER_CHIPS) {
    if (c.yf <= yf + 1e-12) best = c;
    else break;
  }
  return best;
}

export function frontierName(c: FrontierChip, lang: 'ru' | 'en'): string {
  return lang === 'en' && c.nameEn ? c.nameEn : c.name;
}
