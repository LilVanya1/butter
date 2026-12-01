import type { MemTech } from './types';

// 0.0.2b. Поколения интерфейса памяти. Исследование открывает контроллер/шину под новый тип DRAM.
//  - `upto`: до какого года кривой стены памяти (data/memory.ts) дотягивается ядро без кэша с этим интерфейсом;
//  - `bw`: пиковая пропускная способность одного канала (ГБ/с) — от неё считается отставание «на N поколений»
//    (sim/design/memory.ts): быстрый многоядерный чип на старой памяти теряет производительность.
// `ship` — первый массовый чипсет/платформа для ПК; `year` — когда можно начать разработку контроллера
// (стандарт JEDEC / первые образцы памяти, ~2 года до платформы). `cores` — сколько ядер канал «кормит» без потерь
// (двухканальная DDR — 2 ядра Athlon X2 2005; DDR3 — 4–8 ядер; DDR4 четырёхканальная — 16 ядер Threadripper 2017).
// Источники (Wikipedia):
//  FPM: https://en.wikipedia.org/wiki/Dynamic_random-access_memory#Fast_page_mode_DRAM (платы 386, 1987)
//  EDO: Intel 430FX «Triton», 1995 — https://en.wikipedia.org/wiki/Intel_430FX
//  SDRAM: Intel 430VX, 1996; PC66 → PC100 (1998) — https://en.wikipedia.org/wiki/Synchronous_dynamic_random-access_memory
//  DDR: AMD-760, октябрь 2000 — https://en.wikipedia.org/wiki/DDR_SDRAM , https://en.wikipedia.org/wiki/AMD_760
//  DDR2: Intel 915/925 (LGA775), июнь 2004 — https://en.wikipedia.org/wiki/DDR2_SDRAM
//  DDR3: Intel P35, 2007 — https://en.wikipedia.org/wiki/DDR3_SDRAM
//  DDR4: Intel X99 / Haswell-E, август 2014 — https://en.wikipedia.org/wiki/DDR4_SDRAM
//  DDR5: Intel Alder Lake, ноябрь 2021 — https://en.wikipedia.org/wiki/DDR5_SDRAM
// Пропускная способность канала 64 бит: FPM ~0,2 ГБ/с, EDO ~0,27, PC100 0,8, DDR-400 3,2, DDR2-800 6,4,
// DDR3-1600 12,8, DDR4-3200 25,6, DDR5-6400 51,2.
// Цена — разработка контроллера и PHY в $ 2026 (оценка; лицензия IP DDR5 сегодня — единицы млн $,
// своя разработка с валидацией — десятки).
export const MEMGENS: MemTech[] = [
  { id: 'async', name: 'Async DRAM', year: 1971, ship: 1971, cores: 1, upto: 1984, bw: 0.05, cost: 0, days: 0,
    desc: 'Асинхронная DRAM (1103, MK4116, 4164) — есть с начала игры', descEn: 'Asynchronous DRAM (1103, MK4116, 4164) — available from the start', src: 'Intel 1103 (1970), Mostek MK4116 (1976)' },
  { id: 'fpm', name: 'FPM DRAM', year: 1985, ship: 1987, cores: 1, upto: 1993, bw: 0.2, cost: 8e6, days: 130,
    desc: 'Быстрый страничный режим: платы 386/486', descEn: 'Fast page mode: 386/486 boards', src: '386 boards 1987' },
  { id: 'edo', name: 'EDO DRAM', year: 1993, ship: 1995, cores: 1, upto: 1996, bw: 0.27, cost: 15e6, days: 140,
    desc: 'Расширенный вывод данных (Triton 430FX)', descEn: 'Extended data out (Triton 430FX)', src: 'Intel 430FX, 1995' },
  { id: 'sdram', name: 'SDRAM', year: 1994, ship: 1996, cores: 1, upto: 2000, bw: 0.8, cost: 25e6, days: 160,
    desc: 'Синхронная DRAM, PC66/PC100', descEn: 'Synchronous DRAM, PC66/PC100', src: 'Intel 430VX, 1996; PC100 1998' },
  { id: 'ddr', name: 'DDR', year: 1998, ship: 2000, cores: 2, upto: 2004, bw: 3.2, cost: 40e6, days: 170,
    desc: 'Два слова за такт (AMD-760)', descEn: 'Double data rate (AMD-760)', src: 'AMD-760, Oct 2000' },
  { id: 'ddr2', name: 'DDR2', year: 2002, ship: 2004, cores: 4, upto: 2007, bw: 6.4, cost: 55e6, days: 180,
    desc: 'LGA775, Intel 915/925', descEn: 'LGA775, Intel 915/925', src: 'Intel 915/925, Jun 2004' },
  { id: 'ddr3', name: 'DDR3', year: 2005, ship: 2007, cores: 8, upto: 2014, bw: 12.8, cost: 70e6, days: 190,
    desc: 'Intel P35, Core 2 / Nehalem', descEn: 'Intel P35, Core 2 / Nehalem', src: 'Intel P35, 2007' },
  { id: 'ddr4', name: 'DDR4', year: 2012, ship: 2014, cores: 16, upto: 2020, bw: 25.6, cost: 90e6, days: 200,
    desc: 'Haswell-E, Skylake, Zen', descEn: 'Haswell-E, Skylake, Zen', src: 'Intel X99, Aug 2014' },
  { id: 'ddr5', name: 'DDR5', year: 2019, ship: 2021, cores: 32, upto: 2030, bw: 51.2, cost: 120e6, days: 210,
    desc: 'Alder Lake, Zen 4', descEn: 'Alder Lake, Zen 4', src: 'Alder Lake, Nov 2021' },
];
