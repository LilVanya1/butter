// Эпоха памяти: частота ядра (МГц), до которой процессор БЕЗ кэша не упирается в DRAM.
// Оценка: такт шины CPU (4 такта на цикл у 8086/68000, 2 такта у 286/386) / время цикла DRAM tRC.
// Источники:
//  - Intel 1103 (1970, 1 Кбит), Mostek MK4096 (1973), MK4116 (1976, tRAC 150–250 нс):
//    https://en.wikipedia.org/wiki/Dynamic_random-access_memory , https://en.wikipedia.org/wiki/Mostek
//  - 68000: 4-тактовый цикл шины, 8 МГц = 500 нс — работал без кэша и без тактов ожидания:
//    https://en.wikipedia.org/wiki/Motorola_68000
//  - 386 (1985, 2-тактовая шина): уже на 16–25 МГц нужны такты ожидания или внешний кэш (Intel 82385, 1987):
//    https://en.wikipedia.org/wiki/Intel_82385
//  - 486 (1989): 8 КБ кэша на кристалле; FPM/EDO 60–70 нс (1995), SDRAM (1997), DDR (2000):
//    латентность DRAM почти перестала падать (~45–60 нс), растёт только пропускная способность:
//    https://en.wikipedia.org/wiki/CAS_latency , https://en.wikipedia.org/wiki/Synchronous_dynamic_random-access_memory
//  - «Memory wall»: Wulf & McKee, 1995, https://doi.org/10.1145/216585.216588
export const MEM_NOCACHE_MHZ: [number, number][] = [
  [1970, 2], [1974, 5], [1978, 10], [1982, 14], [1985, 16], [1988, 20],
  [1991, 25], [1995, 33], [2000, 40], [2010, 50], [2030, 60],
];

export function memBaseMHz(year: number): number {
  const t = MEM_NOCACHE_MHZ;
  if (year <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (year <= t[i][0]) {
      const [y0, v0] = t[i - 1];
      const [y1, v1] = t[i];
      return v0 + (v1 - v0) * (year - y0) / (y1 - y0);
    }
  }
  return t[t.length - 1][1];
}

// Сколько МГц «добавляет» кэш (КБ): L1 ×3, L2 ×1.2 (на ядро), L3 ×0.12.
// 0.0.2b: `upto` — последний год кривой, до которого дотягивается интерфейс памяти игрока (data/memgen.ts);
// `mult` — контроллер памяти на кристалле (×1,3). Соперники и старые сейвы — без ограничений.
export function memCapMHz(year: number, l1: number, l2: number, l3: number, upto = 9999, mult = 1): number {
  return memBaseMHz(Math.min(year, upto)) * mult + 3 * l1 + 1.2 * l2 + 0.12 * l3;
}
