/* Chip Tycoon — static game data (technology tables, markets, rivals, events).
 * All values are original balance numbers loosely based on real semiconductor history. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};

  // ---------------------------------------------------------------- process nodes
  // ALL MONEY IN THE GAME IS IN CONSTANT 2026 US DOLLARS (see README, "Источники и допущения").
  // Columns:
  //  id, feature nm, year of volume production, fmax MHz (with the era-typical transistor ≈ ×1),
  //  wafer Ø mm, chip-level density tr/mm² (real CPUs/SoCs incl. SRAM), foundry-equivalent wafer
  //  price at introduction (2026 $), D0 new / D0 mature (defects per cm²), kPow (W per transistor per MHz,
  //  calibrated on 4004, 8080, 8086, 286, 486, Pentium, P-MMX, PII, PIII, P4, Core 2, Sandy/Haswell, Zen 2/4), Vdd
  //  Sources: Wikipedia "Transistor count" (densities), CSET 2020 Table 9 (90–5 nm wafer prices, ×1.30 to 2026 $),
  //  TrendForce/TechNode 2025 (3/2/1.4 nm), Berkeley CSM report & TSMC symposium data (D0). Pre-90 nm wafer
  //  prices and pre-1990 D0 are documented assumptions.
  var DESIGN_REF = [2.0e6, 2.6e6, 3.3e6, 4.2e6, 5.3e6, 6.7e6, 8.5e6, 10.7e6, 13.5e6, 17e6, 21e6, 25e6, 29e6, 33e6,
    38e6, 50e6, 69e6, 94e6, 142e6, 234e6, 400e6, 727e6, 770e6, 805e6, 950e6];
  var NODES = [
    ['10um', 10000, 1971, 0.95, 50.8, 188, 1400, 7.0, 2.0, 3.3e-4, 15],
    ['6um', 6000, 1974, 2.5, 50.8, 300, 1500, 6.0, 1.6, 1.0e-4, 12],
    ['3um', 3000, 1977, 8, 76.2, 880, 1700, 5.0, 1.3, 7.0e-6, 5],
    ['2um', 2000, 1979, 12, 100, 1600, 1900, 4.0, 1.0, 3.5e-6, 5],
    ['1.5um', 1500, 1981, 20, 100, 2700, 2000, 3.5, 0.8, 1.8e-6, 5],
    ['1um', 1000, 1984, 33, 125, 6800, 2200, 3.0, 0.6, 3.8e-7, 5],
    ['800nm', 800, 1987, 60, 150, 10500, 2400, 2.5, 0.45, 2.6e-7, 5],
    ['600nm', 600, 1990, 100, 150, 17000, 2600, 2.0, 0.35, 1.3e-7, 3.3],
    ['500nm', 500, 1992, 133, 200, 22000, 2800, 1.8, 0.30, 9.0e-8, 3.3],
    ['350nm', 350, 1994, 200, 200, 39000, 3000, 1.5, 0.22, 6.0e-8, 3.3],
    ['250nm', 250, 1996, 450, 200, 70000, 3100, 1.3, 0.20, 2.6e-8, 2.5],
    ['180nm', 180, 1999, 1100, 200, 220000, 3200, 1.2, 0.17, 8.0e-9, 1.7],
    ['130nm', 130, 2001, 2400, 300, 550000, 3300, 1.0, 0.15, 2.1e-9, 1.5],
    ['90nm', 90, 2003, 3000, 300, 1200000, 3300, 0.9, 0.13, 1.2e-9, 1.3],
    ['65nm', 65, 2005, 2900, 300, 2000000, 3850, 0.8, 0.12, 6.0e-10, 1.25],
    ['45nm', 45, 2007, 2800, 300, 3300000, 4550, 0.7, 0.11, 3.5e-10, 1.2],
    ['32nm', 32, 2009, 2900, 300, 5500000, 5800, 0.65, 0.10, 2.0e-10, 1.1],
    ['22nm', 22, 2012, 3000, 300, 8000000, 7300, 0.6, 0.10, 8.0e-11, 1.05],
    ['14nm', 14, 2014, 3500, 300, 14000000, 8000, 0.6, 0.10, 4.5e-11, 1.0],
    ['10nm', 10, 2016, 3500, 300, 40000000, 9000, 0.6, 0.10, 2.8e-11, 0.95],
    ['7nm', 7, 2018, 3500, 300, 75000000, 12200, 0.5, 0.09, 1.8e-11, 0.9],
    ['5nm', 5, 2020, 4200, 300, 130000000, 22000, 0.4, 0.08, 1.1e-11, 0.85],
    ['3nm', 3, 2022, 4000, 300, 180000000, 25000, 0.45, 0.08, 8.0e-12, 0.8],
    ['2nm', 2, 2025, 3800, 300, 230000000, 31500, 0.5, 0.08, 6.5e-12, 0.75],
    ['1.4nm', 1.4, 2028, 3900, 300, 290000000, 47000, 0.5, 0.08, 5.2e-12, 0.7]
  ];
  CT.NODES = NODES.map(function (r, i) {
    var f = r[1];
    return {
      id: r[0], idx: i, nm: f, year: r[2], fmax: r[3], wafer: r[4],
      label: f >= 1000 ? (f / 1000) + ' мкм' : f + ' nm',
      labelEn: f >= 1000 ? (f / 1000) + ' µm' : f + ' nm',
      density: r[5],          // transistors per mm² (whole chip, logic + SRAM)
      waferPrice: r[6],       // foundry-equivalent price of a processed wafer at introduction, 2026 $
      d0New: r[7], d0Mature: r[8],
      kPow: r[9],
      vdd: r[10],             // typical core supply voltage, V (4004 datasheet −15 V; 5 V era; 3.3 V…0.7 V)             // dynamic power, W per (transistor·MHz), before transistor-type multiplier
      // process research (2026 $): grows ~36% per generation, ≈ $4.5M for 6 µm … ≈ $2.9B for 3 nm (assumption)
      cost: i === 0 ? 0 : Math.round(3.3e6 * Math.pow(1.36, i) / 1e4) * 1e4,
      days: i === 0 ? 0 : Math.round(150 + i * 10),
      // reference design cost (2026 $) for a typical ~100 mm² chip on this node: IBS (via SemiEngineering 2018 /
      // Tom's Hardware 2023) for 65 nm…2 nm, back-extrapolated ≈ ÷1.25 per older generation (a 4004-size chip ≈ $0.75M)
      designRef: DESIGN_REF[i]
    };
  });
  // ---------------------------------------------------------------- transistor technology
  // fm = clock multiplier, pm = power multiplier, leak = static leakage share
  CT.TRANSISTORS = [
    { id: 'PMOS', name: 'PMOS', year: 1971, fm: 0.8, pm: 1.25, leak: 0.02, cost: 0, days: 0, minNode: 0 },
    // research costs in 2026 $ (assumptions scaled to the node-research curve)
    { id: 'NMOS', name: 'NMOS', year: 1974, fm: 1.0, pm: 1.0, leak: 0.03, cost: 3e6, days: 160, minNode: 0 },
    { id: 'CMOS', name: 'CMOS', year: 1980, fm: 1.05, pm: 0.32, leak: 0.03, cost: 8e6, days: 210, minNode: 2 },
    { id: 'BiCMOS', name: 'BiCMOS', year: 1989, fm: 1.2, pm: 0.38, leak: 0.05, cost: 18e6, days: 230, minNode: 5 },
    // Intel 90 nm (2003) strained silicon, 45 nm (2007) high-k/metal gate, 22 nm (2012) FinFET, Samsung 3 nm (2022) GAA
    { id: 'Strained', name: 'Strained Si', nameRu: 'Напряж. кремний', year: 2003, fm: 1.25, pm: 0.3, leak: 0.12, cost: 120e6, days: 270, minNode: 13 },
    { id: 'HKMG', name: 'High-K / Metal Gate', year: 2007, fm: 1.3, pm: 0.24, leak: 0.06, cost: 280e6, days: 290, minNode: 15 },
    { id: 'FinFET', name: 'FinFET', year: 2012, fm: 1.35, pm: 0.17, leak: 0.04, cost: 600e6, days: 310, minNode: 17 },
    { id: 'GAA', name: 'GAA (nanosheet)', year: 2022, fm: 1.42, pm: 0.12, leak: 0.03, cost: 1.3e9, days: 340, minNode: 22 }
  ];

  // ---------------------------------------------------------------- packages
  // maxArea mm², maxPow W, rth = °C per W (thermal resistance), pins limit cores.
  // cost = package + assembly per chip at introduction, 2026 $; it falls ~60% as the package matures.
  // Test & handling is added on top as 20% of the die cost (CSET 2020: ATP ≈ 33% of foundry die cost overall).
  CT.PACKAGES = [
    { id: 'DIP', name: 'DIP', year: 1971, maxArea: 64, maxPow: 3, rth: 14, cost: 12, maxCores: 1, cost0: 0, days: 0 },
    { id: 'PLCC', name: 'PLCC', year: 1982, maxArea: 130, maxPow: 8, rth: 5.5, cost: 12, maxCores: 1, cost0: 4e6, days: 150 },
    { id: 'PGA', name: 'PGA', year: 1986, maxArea: 300, maxPow: 45, rth: 1.4, cost: 40, maxCores: 2, cost0: 12e6, days: 190 },
    { id: 'BGA', name: 'BGA', year: 1995, maxArea: 420, maxPow: 95, rth: 0.62, cost: 18, maxCores: 8, cost0: 45e6, days: 210 },
    { id: 'LGA', name: 'LGA', year: 2004, maxArea: 650, maxPow: 220, rth: 0.3, cost: 15, maxCores: 32, cost0: 170e6, days: 230 },
    { id: 'MCM', name: 'MCM / Chiplets', year: 2012, maxArea: 1300, maxPow: 420, rth: 0.16, cost: 60, maxCores: 128, chiplet: true, cost0: 700e6, days: 270 }
  ];

  // ---------------------------------------------------------------- architecture features
  // ipc = IPC multiplier − 1 (features multiply). reqT = logic transistors per core needed for the full effect
  // (calibrated so 4004 ≈ 0.12, 486 ≈ 0.7, Pentium ≈ 1.6, Pentium Pro ≈ 2.9, PIII ≈ 3.8, Core 2 ≈ 5 IPC (Dhrystone-like)).
  CT.ARCH = [
    { id: 'bp', year: 1985, ipc: 1.5, reqT: 6e5, cost: 5e6, days: 170, name: 'Pipelining & Branch Prediction', nameRu: 'Конвейер и предсказание переходов', desc: 'Инструкция почти каждый такт (класс 486)', descEn: 'Close to one instruction per clock (486-class)' },
    { id: 'ss', year: 1993, ipc: 1.2, reqT: 2.5e6, cost: 20e6, days: 210, req: 'bp', name: 'Superscalar', nameRu: 'Суперскалярность', desc: 'Несколько инструкций за такт', descEn: 'Multiple instructions per clock' },
    { id: 'ooo', year: 1995, ipc: 0.5, reqT: 3e6, cost: 60e6, days: 240, req: 'ss', name: 'Out-of-Order', nameRu: 'Внеочередное исполнение', desc: 'Динамическое планирование', descEn: 'Dynamic instruction scheduling' },
    { id: 'simd', year: 1997, ipc: 0.1, reqT: 5e6, cost: 50e6, days: 210, name: 'SIMD', nameRu: 'SIMD-инструкции', desc: 'Векторные вычисления', descEn: 'Vector processing' },
    { id: 'smt', year: 2002, ipc: 0, reqT: 2e7, smt: 0.22, cost: 150e6, days: 250, req: 'ooo', name: 'SMT', nameRu: 'SMT (Hyper-threading)', desc: 'Два потока на ядро (включается в проекте)', descEn: 'Two threads per core (toggle in design)' },
    { id: 'x64', year: 2003, ipc: 0.05, reqT: 1e7, cost: 130e6, days: 230, name: '64-bit', nameRu: '64-битная адресация', desc: 'Больше памяти', descEn: 'Larger address space' },
    { id: 'soc', year: 2010, ipc: 0.05, reqT: 1e7, pow: -0.1, cost: 380e6, days: 270, name: 'System on Chip', nameRu: 'Система на кристалле', desc: '−10% энергопотребления', descEn: '−10% power' },
    { id: 'het', year: 2018, ipc: 0.15, reqT: 1e8, pow: -0.08, cost: 900e6, days: 310, req: 'soc', name: 'Heterogeneous', nameRu: 'Гетерогенные ядра', desc: 'Ускорители и big.LITTLE', descEn: 'Accelerators & big.LITTLE' }
  ];

  // ---------------------------------------------------------------- market segments
  // share of total demand, price anchor = fraction of the flagship reference price (CT.PRICE_REF, 2026 $),
  // price elasticity, perf target relative to frontier,
  // power sensitivity (W at which score halves), perf weight exponent
  CT.SEGMENTS = [
    { id: 'high', name: 'High-end', nameRu: 'Флагманы', share: 0.06, anchor: [[1971, 1], [2030, 1]], elast: 0.9, perfRel: 1.0, powHalf: 400, perfExp: 1.6 },
    { id: 'mid', name: 'Mid-range', nameRu: 'Средний класс', share: 0.24, anchor: [[1971, 0.3], [1995, 0.32], [2022, 0.5], [2030, 0.5]], elast: 1.4, perfRel: 0.55, powHalf: 150, perfExp: 1.15 },
    { id: 'low', name: 'Budget', nameRu: 'Бюджетный', share: 0.40, anchor: [[1971, 0.08], [1995, 0.1], [2022, 0.22], [2030, 0.22]], elast: 2.1, perfRel: 0.25, powHalf: 60, perfExp: 0.8 },
    { id: 'emb', name: 'Industrial/Embedded', nameRu: 'Промышленный/встраиваемый', share: 0.30, anchor: [[1971, 0.03], [1995, 0.03], [2022, 0.05], [2030, 0.05]], elast: 1.8, perfRel: 0.08, powHalf: 4, perfExp: 0.6 }
  ];

  // flagship CPU reference price by year, 2026 $ (launch list prices converted with CPI):
  // 1971 Intel 4004 $60 → ≈$500; 1993 Pentium 60/66 $878/$965 → ≈$2,050/2,250; 2007 Core 2 Extreme QX9650 $999 → ≈$1,630;
  // 2022 Core i9-13900K $589 → ≈$640. Intermediate points interpolated.
  CT.PRICE_REF = [[1971, 500], [1978, 1400], [1985, 1700], [1993, 2200], [2000, 1700], [2007, 1600], [2015, 1100], [2022, 800], [2030, 800]];
  // segment price ratios widen in the past: 1982 8088 ≈ $10–20 vs 286 $360; 2022 i5-13600K $319 / i3-13100 $134 vs i9 $589
  CT.segAnchor = function (seg, yf) { return CT.logInterp(seg.anchor, yf) * CT.logInterp(CT.PRICE_REF, yf); };

  // frontier performance (MIPS) by year, log-linear interpolation
  // Dhrystone-class MIPS of the fastest desktop CPU, Wikipedia "Instructions per second": 4004 0.092 (1971),
  // 8080 0.29 (1974), 286 1.28 (1982), Pentium 100 188 (1994), Pentium Pro 541 (1996), PIII 2,054 (1999),
  // P4 EE 9,726 (2003), Core 2 X6800 27,079 (2006), i7 920 82,300 (2008), i7-5960X 298,190 (2014),
  // i9-9900K 412,090 (2018), Ryzen 9 3950X 749,070 (2019); 2022+ extrapolated. 1987–1992 follow the real desktop
  // envelope (68030 18 MIPS, 486DX 8.7, 68040 44, 486DX2 25.6) instead of a straight log line.
  CT.FRONTIER = [[1971, 0.09], [1974, 0.29], [1978, 0.5], [1982, 1.3], [1985, 4], [1987, 8], [1989, 15], [1991, 30], [1992.5, 50], [1994, 188], [1996, 541], [1999, 2050], [2003, 9700],
    [2006, 27000], [2008, 82000], [2011, 150000], [2014, 298000], [2018, 412000], [2019, 749000], [2022, 1100000], [2025, 1500000], [2030, 2500000]];

  // ---------------------------------------------------------------- marketing tiers
  CT.MARKETING = [
    { id: 'flyers', year: 1971, cost: 250e3, days: 30, boost: 0.08, brand: 1, name: 'Trade flyers', nameRu: 'Листовки для дилеров' },
    { id: 'press', year: 1971, cost: 1e6, days: 45, boost: 0.15, brand: 3, name: 'Trade press ads', nameRu: 'Реклама в отраслевой прессе' },
    { id: 'expo', year: 1976, cost: 3e6, days: 60, boost: 0.25, brand: 5, name: 'Trade show booth', nameRu: 'Стенд на выставке' },
    { id: 'tv', year: 1984, cost: 10e6, days: 90, boost: 0.38, brand: 8, name: 'TV commercials', nameRu: 'Реклама на ТВ' },
    { id: 'web', year: 1997, cost: 30e6, days: 120, boost: 0.5, brand: 11, name: 'Internet campaign', nameRu: 'Интернет-кампания' },
    { id: 'global', year: 2005, cost: 100e6, days: 180, boost: 0.7, brand: 16, name: 'Global brand campaign', nameRu: 'Глобальная бренд-кампания' }
  ];

  // ---------------------------------------------------------------- AI rivals
  CT.RIVALS = [
    { id: 'kvant', name: 'Kvant Micro', color: '#4ea1ff', focus: 'high', style: 'perf', lag: 0.6, cash: 100e6, brand: 35, prefix: 'KV' },
    { id: 'orion', name: 'Orion Semi', color: '#ff6b6b', focus: 'mid', style: 'balanced', lag: 1.0, cash: 75e6, brand: 28, prefix: 'Orion ' },
    { id: 'zephyr', name: 'Zephyr Logic', color: '#b48cff', focus: 'emb', style: 'value', lag: 1.3, cash: 58e6, brand: 25, prefix: 'Z' },
    { id: 'mosaic', name: 'Mosaic Devices', color: '#38d39f', focus: 'low', style: 'value', lag: 1.6, cash: 50e6, brand: 22, prefix: 'MX-' }
  ];

  // ---------------------------------------------------------------- difficulty
  CT.DIFFICULTY = {
  // start capital in 2026 $: Intel was founded in 1968 with $2.5M ≈ $24M today (normal ≈ that).
    easy: { cash: 32e6, lines: 4, demand: 1.25, rival: 0.8, rate: 0.00008, brand: 30, loanBase: 25e6 },
    normal: { cash: 22e6, lines: 4, demand: 1.0, rival: 1.0, rate: 0.00012, brand: 20, loanBase: 16e6 },
    hard: { cash: 15e6, lines: 3, demand: 0.85, rival: 1.25, rate: 0.00018, brand: 12, loanBase: 8e6 }
  };

  // ---------------------------------------------------------------- scripted world events
  // mult: demand multiplier per segment while active (days)
  CT.WORLD_EVENTS = [
    { y: 1973, m: 10, days: 300, mult: { all: 0.85 }, ru: 'Нефтяной кризис: спрос на электронику снизился.', en: 'Oil crisis: electronics demand falls.' },
    { y: 1977, m: 6, days: 540, mult: { low: 1.3, mid: 1.2 }, ru: 'Бум домашних компьютеров! Бюджетный и средний сегменты растут.', en: 'Home computer boom! Budget and mid-range demand surges.' },
    { y: 1981, m: 8, days: 720, mult: { mid: 1.3, high: 1.2 }, ru: 'Персональный компьютер для офиса становится стандартом.', en: 'The office personal computer becomes a standard.' },
    { y: 1985, m: 3, days: 240, mult: { all: 0.9 }, ru: 'Обвал цен на память: отрасль сокращает расходы.', en: 'Memory price crash: the industry tightens budgets.' },
    { y: 1995, m: 8, days: 540, mult: { mid: 1.25, low: 1.2 }, ru: 'Новая графическая ОС подстёгивает продажи ПК.', en: 'A new graphical OS boosts PC sales.' },
    { y: 1999, m: 1, days: 450, mult: { high: 1.35, mid: 1.2 }, ru: 'Доткомовая лихорадка: серверы и ПК раскупают.', en: 'Dot-com fever: servers and PCs fly off shelves.' },
    { y: 2001, m: 4, days: 420, mult: { high: 0.7, mid: 0.85 }, ru: 'Крах доткомов: компании урезают закупки.', en: 'Dot-com crash: companies cut purchases.' },
    { y: 2007, m: 6, days: 900, mult: { emb: 1.35 }, ru: 'Эпоха смартфонов: встраиваемые чипы нарасхват.', en: 'Smartphone era: embedded chips in high demand.' },
    { y: 2008, m: 10, days: 360, mult: { all: 0.78 }, ru: 'Мировой финансовый кризис бьёт по спросу.', en: 'Global financial crisis hits demand.' },
    { y: 2020, m: 4, days: 540, mult: { all: 1.25 }, ru: 'Удалёнка и дефицит чипов: спрос бьёт рекорды.', en: 'Remote work and chip shortage: record demand.' },
    { y: 2023, m: 1, days: 1500, mult: { high: 1.4 }, ru: 'Бум ИИ: дата-центры скупают мощные процессоры.', en: 'AI boom: data centres buy every fast CPU.' }
  ];

  // random flavour headlines (no gameplay effect)
  CT.FLAVOUR = {
    ru: ['Аналитики спорят, сколько транзисторов поместится на кристалл через 10 лет.',
      'Студенты собрали компьютер в гараже и мечтают о собственном чипе.',
      'Журнал «Электроника» сравнил процессоры года.',
      'Инженеры жалуются на нехватку чистых комнат.',
      'Цены на кремниевые пластины слегка выросли.',
      'Конференция по полупроводникам собрала рекордную аудиторию.',
      'Новый компилятор ускоряет программы на 5%.',
      'Профсоюз монтажников требует повышения зарплат.',
      'Хакеры нашли ошибку в инструкции деления у одного из конкурентов.',
      'Эксперты: «закон Мура жив, но устал».',
      'Венчурные фонды присматриваются к стартапам в области ИИ-ускорителей.',
      'Поставщик литографов объявил о задержке поставок.'],
    en: ['Analysts debate how many transistors will fit on a die in ten years.',
      'Students built a computer in a garage and dream of their own chip.',
      'Electronics Monthly compares the processors of the year.',
      'Engineers complain about a shortage of cleanrooms.',
      'Silicon wafer prices tick up slightly.',
      'Semiconductor conference draws a record crowd.',
      'A new compiler speeds programs up by 5%.',
      'Assembly workers union demands higher wages.',
      'Hackers found a division bug in a rival\'s chip.',
      'Experts: "Moore\'s law is alive, just tired."',
      'VC funds eye AI-accelerator start-ups.',
      'A lithography vendor announces shipping delays.']
  };

  CT.LOGO_SHAPES = ['circle', 'square', 'diamond', 'hexagon', 'triangle', 'chip'];
  CT.START_YEAR = 1971;
  CT.END_YEAR = 2030;
  CT.SAVE_SLOTS = 5;
  CT.VERSION = '2.1.0';
  CT.SAVE_FORMAT = 3; // v2 = constant 2026 dollars; v3 = historical rivals
  CT.MIN_SAVE_FORMAT = 2; // format-2 saves still load (as legacy: fictional rivals only)
})(typeof window !== 'undefined' ? window : globalThis);
