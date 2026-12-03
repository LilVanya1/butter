import type { ClientDef, ContractKind, TenderReq } from '../types/contracts';

export const CONTRACT_CLIENTS: Record<string, ClientDef> = {
  busicom: { id: 'busicom', nameRu: 'Busicom (Nippon Calc)', nameEn: 'Busicom (Nippon Calc)', sector: 'auto' },
  ibn: { id: 'ibn', nameRu: 'IBM', nameEn: 'IBM', sector: 'pc' },
  atarri: { id: 'atarri', nameRu: 'Atari', nameEn: 'Atari', sector: 'console' },
  nintendu: { id: 'nintendu', nameRu: 'Nintendo', nameEn: 'Nintendo', sector: 'console' },
  sega: { id: 'sega', nameRu: 'Sega', nameEn: 'Sega', sector: 'console' },
  sany: { id: 'sany', nameRu: 'Sony PlayStation', nameEn: 'Sony PlayStation', sector: 'console' },
  xboks: { id: 'xboks', nameRu: 'Microsoft Xbox', nameEn: 'Microsoft Xbox', sector: 'console' },
  appel: { id: 'appel', nameRu: 'Apple', nameEn: 'Apple', sector: 'pc' },
  aerospace: { id: 'aerospace', nameRu: 'NASA / JPL', nameEn: 'NASA / JPL', sector: 'gov' },
  automotors: { id: 'automotors', nameRu: 'GM / Delco Electronics', nameEn: 'GM / Delco Electronics', sector: 'auto' },
  oem_pc: { id: 'oem_pc', nameRu: 'Compaq / Dell OEM', nameEn: 'Compaq / Dell OEM', sector: 'pc' },
  cloud_dc: { id: 'cloud_dc', nameRu: 'AWS / Cloud DC', nameEn: 'AWS / Cloud DC', sector: 'cloud' },
  industrial: { id: 'industrial', nameRu: 'Siemens / Rockwell Control', nameEn: 'Siemens / Rockwell Control', sector: 'auto' },
};

export interface HistTenderDef {
  id: string;
  clientId: string;
  kind: ContractKind;
  yearOpen: number;
  windowDays: number;
  devDays: number;
  durationDays: number;
  unitsTotal: number;
  req: TenderReq;
  costPlusMargin?: number;
  maxNreShare: number;
  secondSourceRival?: string;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
}

export const HIST_TENDERS: HistTenderDef[] = [
  {
    id: 'busicom_1971', clientId: 'busicom', kind: 'semi_custom', yearOpen: 1971.2, windowDays: 450, devDays: 300, durationDays: 1095, unitsTotal: 60_000,
    req: { minPerf: 0.055, maxPower: 1.5, maxTemp: 72, maxPrice: 250, pkgClass: 'compact' }, maxNreShare: 0.45,
    titleRu: 'Калькулятор Busicom 141-PF (проект MCS-4 / 4004)', titleEn: 'Busicom 141-PF Calculator (MCS-4 / 4004)',
    descRu: 'Заказная разработка 4-битного чипа под печатные калькуляторы (до 45 % NRE авансом; прототип Intel 4004).',
    descEn: 'Semi-custom 4-bit printing calculator MCU with up to 45% NRE advance (Intel 4004 contract).',
  },
  {
    id: 'gm_delco_1976', clientId: 'automotors', kind: 'semi_custom', yearOpen: 1976.3, windowDays: 480, devDays: 520, durationDays: 1825, unitsTotal: 450_000,
    req: { minPerf: 0.25, maxPower: 3.0, maxTemp: 76, maxPrice: 75, pkgClass: 'compact' }, maxNreShare: 0.35,
    titleRu: 'ЭБУ и бортовой компьютер GM / Delco (GMCM / MC6801)', titleEn: 'GM Delco Engine ECU & TripMaster (GMCM / 6801)',
    descRu: 'Первые автоконтроллеры под нормы выбросов США и бортовой компьютер Cadillac (до 35 % NRE).',
    descEn: 'Custom automotive ECU and digital trip computer silicon with up to 35% NRE (Motorola 6801 era).',
  },
  {
    id: 'atarri_1977', clientId: 'atarri', kind: 'fixed', yearOpen: 1977.0, windowDays: 450, devDays: 450, durationDays: 1825, unitsTotal: 2_200_000,
    req: { minPerf: 0.22, maxPower: 3.5, maxTemp: 76, maxPrice: 55, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Игровая приставка Atari 2600 (MOS 6507)', titleEn: 'Atari 2600 VCS CPU (MOS 6507)',
    descRu: 'Дешёвый серийный микропроцессор с полки (без NRE) в урезанном компактном DIP-корпусе.',
    descEn: 'Off-the-shelf cost-reduced compact DIP CPU supply (no NRE; MOS 6507 benchmark).',
  },
  {
    id: 'aero_1978', clientId: 'aerospace', kind: 'cost_plus', yearOpen: 1978.2, windowDays: 540, devDays: 600, durationDays: 1825, unitsTotal: 45_000,
    req: { minPerf: 0.24, maxPower: 2.5, maxTemp: 64, maxPrice: 460, pkgClass: 'compact' }, costPlusMargin: 0.35, maxNreShare: 0.45,
    titleRu: 'Радиационно-стойкий борт NASA Voyager / Galileo (RCA 1802)', titleEn: 'NASA Voyager / Galileo Rad-Hard Flight CPU (1802)',
    descRu: 'Малая космическая серия с жёстким теплопакетом: оплата «себестоимость + 35 %» и аванс NRE.',
    descEn: 'Low-volume space-grade rad-hard processor (cost + 35% margin plus NRE support).',
  },
  {
    id: 'ibn_pc_1980', clientId: 'ibn', kind: 'second_source', yearOpen: 1980.25, windowDays: 540, devDays: 820, durationDays: 1460, unitsTotal: 3_500_000,
    req: { minPerf: 0.32, maxPower: 5.0, maxTemp: 80, maxPrice: 120, pkgClass: 'compact' }, maxNreShare: 0, secondSourceRival: 'amb',
    titleRu: 'IBM PC 5150 (Intel 8088 + 2-й поставщик)', titleEn: 'IBM PC 5150 OEM (Intel 8088 + Second Source)',
    descRu: 'Серийный OEM-контракт IBM (без NRE): поставка 16-бит CPU и обязательная лицензия второму источнику (AMB).',
    descEn: 'Landmark IBM off-the-shelf PC supply (0% NRE); requires mandatory second-source license to AMB.',
  },
  {
    id: 'apple_mac_1983', clientId: 'appel', kind: 'fixed', yearOpen: 1983.0, windowDays: 480, devDays: 720, durationDays: 1460, unitsTotal: 900_000,
    req: { minPerf: 1.15, maxPower: 4.0, maxTemp: 76, maxPrice: 135, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Apple Lisa / Macintosh 128K (Motorola 68000)', titleEn: 'Apple Lisa / Macintosh 128K (68000 COTS)',
    descRu: 'Серийная поставка чистого 32-битного CISC-процессора на ~8 МГц для графической ОС Apple (без NRE).',
    descEn: 'Serial off-the-shelf 8 MHz 32-bit clean CISC processor supply for GUI desktop Macs (no NRE).',
  },
  {
    id: 'nintendu_1983', clientId: 'nintendu', kind: 'fixed', yearOpen: 1983.5, windowDays: 540, devDays: 750, durationDays: 1825, unitsTotal: 7_500_000,
    req: { minPerf: 0.45, maxPower: 4.5, maxTemp: 80, maxPrice: 42, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Nintendo Famicom / NES (Ricoh 2A03 / 6502)', titleEn: 'Nintendo Famicom / NES CPU (Ricoh 2A03)',
    descRu: 'Массовая OEM-серия дешёвых 8-битных чипов без NRE для консоли Nintendo.',
    descEn: 'High-volume low-cost 8-bit serial OEM console supply (no NRE; 6502/2A03 class).',
  },
  {
    id: 'sega_genesis_1988', clientId: 'sega', kind: 'fixed', yearOpen: 1988.5, windowDays: 500, devDays: 720, durationDays: 1825, unitsTotal: 6_500_000,
    req: { minPerf: 1.4, maxPower: 4.0, maxTemp: 78, maxPrice: 44, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Sega Mega Drive / Genesis (68000 @ 7,6 МГц)', titleEn: 'Sega Mega Drive / Genesis CPU (68000 OEM)',
    descRu: 'Дешёвый серийный контракт на проверенную 16/32-битную архитектуру для 16-битной консоли (без NRE).',
    descEn: 'Cost-optimized serial OEM supply of 7.6 MHz 68000-class silicon (0% NRE).',
  },
  {
    id: 'appel_1993', clientId: 'appel', kind: 'exclusive', yearOpen: 1993.0, windowDays: 540, devDays: 1200, durationDays: 1460, unitsTotal: 2_500_000,
    req: { minPerf: 70, maxPower: 25, maxTemp: 80, maxPrice: 380, pkgClass: 'desktop', needFpu: true }, maxNreShare: 0.4,
    titleRu: 'Apple Power Macintosh (PowerPC 601, эксклюзив)', titleEn: 'Apple Power Macintosh (PowerPC 601 Exclusive)',
    descRu: 'Эксклюзивный тираж для перехода Mac на RISC/FPU с высокой удельной скоростью на ватт.',
    descEn: 'Exclusive CPU production run for Power Mac transition; requires on-die FPU and cool thermals.',
  },
  {
    id: 'sony_ps1_1994', clientId: 'sany', kind: 'fixed', yearOpen: 1994.3, windowDays: 540, devDays: 950, durationDays: 2190, unitsTotal: 14_000_000,
    req: { minPerf: 28, maxPower: 12, maxTemp: 80, maxPrice: 68, pkgClass: 'compact', needFpu: true }, maxNreShare: 0,
    titleRu: 'Sony PlayStation 1 (MIPS R3000A / LSI OEM)', titleEn: 'Sony PlayStation 1 CPU (R3000A OEM)',
    descRu: 'Серийный OEM-контракт на 33-МГц RISC-процессор для первой 3D-консоли Sony (без NRE).',
    descEn: 'Serial OEM contract for 33 MHz RISC silicon powering the original PlayStation (0% NRE).',
  },
  {
    id: 'auto_1995', clientId: 'automotors', kind: 'fixed', yearOpen: 1995.0, windowDays: 540, devDays: 800, durationDays: 2190, unitsTotal: 6_000_000,
    req: { minPerf: 25, maxPower: 12, maxTemp: 70, maxPrice: 58, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Контроллер двигателя GM / Bosch (TriCore-класс)', titleEn: 'GM / Bosch Engine ECU (TriCore-class OEM)',
    descRu: 'Шестилетний серийный автоконтракт (OEM без NRE) на проверенном холодном кристалле.',
    descEn: 'Six-year automotive OEM lifecycle (no NRE) requiring low TDP and tight thermal margin.',
  },
  {
    id: 'aero_1996', clientId: 'aerospace', kind: 'cost_plus', yearOpen: 1996.4, windowDays: 540, devDays: 900, durationDays: 1825, unitsTotal: 180_000,
    req: { minPerf: 120, maxPower: 18, maxTemp: 66, maxPrice: 620, pkgClass: 'any', needFpu: true }, costPlusMargin: 0.32, maxNreShare: 0.45,
    titleRu: 'NASA Mars Pathfinder / МКС (IBM RAD6000)', titleEn: 'NASA Mars Pathfinder / ISS (RAD6000 Cost+)',
    descRu: 'Рад-стойкая авионика на базе RISC с FPU: оплата по себестоимости + 32 % маржи + NRE.',
    descEn: 'Radiation-hardened space PowerPC/RISC silicon: cost + 32% margin and NRE funding.',
  },
  {
    id: 'sany_ps2_1999', clientId: 'sany', kind: 'semi_custom', yearOpen: 1999.2, windowDays: 540, devDays: 1350, durationDays: 2190, unitsTotal: 22_000_000,
    req: { minPerf: 550, maxPower: 55, maxTemp: 82, maxPrice: 135, pkgClass: 'desktop', needFpu: true }, maxNreShare: 0.5,
    titleRu: 'Sony PlayStation 2 (Emotion Engine R5900)', titleEn: 'Sony PlayStation 2 (Emotion Engine Semi-Custom)',
    descRu: 'Полузаказной векторный SoC (~295 МГц, 250 нм) с софинансированием до 50 % NRE.',
    descEn: '295 MHz custom vector console CPU co-funded with up to 50% upfront NRE.',
  },
  {
    id: 'xboks_2004', clientId: 'xboks', kind: 'semi_custom', yearOpen: 2004.4, windowDays: 540, devDays: 1350, durationDays: 2190, unitsTotal: 18_000_000,
    req: { minPerf: 5000, maxPower: 105, maxTemp: 85, maxPrice: 175, pkgClass: 'desktop', minCores: 2, needFpu: true }, maxNreShare: 0.55,
    titleRu: 'Microsoft Xbox 360 (Xenon 3-Core SMT)', titleEn: 'Microsoft Xbox 360 (Xenon Multi-Core Semi-Custom)',
    descRu: 'Крупный заказ на многоядерный консольный PowerPC SoC с авансом NRE до 55 %.',
    descEn: 'High-volume multi-core SMT console SoC with up to 55% NRE advance.',
  },
  {
    id: 'appel_2005', clientId: 'appel', kind: 'exclusive', yearOpen: 2005.4, windowDays: 540, devDays: 950, durationDays: 1825, unitsTotal: 9_000_000,
    req: { minPerf: 9000, maxPower: 42, maxTemp: 80, maxPrice: 260, pkgClass: 'any', minCores: 2, needFpu: true }, maxNreShare: 0.35,
    titleRu: 'Переход Apple Mac на x86 (Core Duo / Yonah)', titleEn: 'Apple Mac Intel Transition (Core Duo Exclusive)',
    descRu: 'Эксклюзивный заказ на холодный двуядерный мобильный/десктопный чип высокой эффективности.',
    descEn: 'Exclusive low-TDP dual-core supply for Apple MacBook and iMac transition.',
  },
  {
    id: 'auto_2015', clientId: 'automotors', kind: 'fixed', yearOpen: 2015.0, windowDays: 540, devDays: 950, durationDays: 2190, unitsTotal: 12_000_000,
    req: { minPerf: 60000, maxPower: 25, maxTemp: 72, maxPrice: 82, pkgClass: 'compact', minCores: 4, needIgpu: true }, maxNreShare: 0,
    titleRu: 'Бортовой компьютер и автопилот ADAS 2015', titleEn: 'Automotive Cockpit & ADAS SoC 2015',
    descRu: 'Долгий серийный OEM-контракт (без NRE) на энергоэффективный 4-ядерный SoC с iGPU.',
    descEn: 'Long-term serial OEM contract (no NRE) for an efficient quad-core SoC with iGPU.',
  },
  {
    id: 'sany_ps5_2019', clientId: 'sany', kind: 'semi_custom', yearOpen: 2019.0, windowDays: 540, devDays: 1400, durationDays: 2190, unitsTotal: 25_000_000,
    req: { minPerf: 180_000, maxPower: 180, maxTemp: 85, maxPrice: 245, pkgClass: 'desktop', minCores: 8, needFpu: true, needIgpu: true }, maxNreShare: 0.6,
    titleRu: 'Sony PlayStation 5 (AMD Oberon 8C/RDNA2)', titleEn: 'Sony PlayStation 5 (Oberon 8-Core Semi-Custom APU)',
    descRu: 'Крупнейший semi-custom APU эпохи (7 нм, 8 ядер + мощный GPU) с авансом NRE до 60 %.',
    descEn: 'Landmark 8-core semi-custom console APU contract with iGPU and up to 60% NRE.',
  },
  {
    id: 'cloud_aws_2022', clientId: 'cloud_dc', kind: 'semi_custom', yearOpen: 2022.0, windowDays: 540, devDays: 1200, durationDays: 1825, unitsTotal: 7_500_000,
    req: { minPerf: 450_000, maxPower: 240, maxTemp: 85, maxPrice: 680, pkgClass: 'server', minCores: 32, needFpu: true }, maxNreShare: 0.45,
    titleRu: 'Облачный сервер AWS Graviton3 (64 ядра)', titleEn: 'AWS Graviton3 Hyperscale Server SoC',
    descRu: 'Полузаказной серверный процессор под облачные ЦОД с высокой энергоэффективностью (до 45 % NRE).',
    descEn: 'Custom high-core-count cloud data-center server processor with up to 45% NRE advance.',
  },
  {
    id: 'apple_ii_1977', clientId: 'appel', kind: 'fixed', yearOpen: 1977.3, windowDays: 450, devDays: 420, durationDays: 1825, unitsTotal: 400_000,
    req: { minPerf: 0.4, maxPower: 1.0, maxTemp: 75, maxPrice: 60, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Apple II (MOS 6502, 1 МГц)', titleEn: 'Apple II (MOS 6502 @ 1 MHz)',
    descRu: 'Стив Возняк выбрал самый дешёвый 8-битный процессор на рынке. Серийная поставка без NRE.',
    descEn: 'Wozniak picked the cheapest 8-bit CPU on the market. Serial supply, no NRE.',
  },
  {
    id: 'ibm_at_1983', clientId: 'ibn', kind: 'second_source', yearOpen: 1983.0, windowDays: 480, devDays: 640, durationDays: 1460, unitsTotal: 1_500_000,
    req: { minPerf: 0.9, maxPower: 3.3, maxTemp: 80, maxPrice: 330, pkgClass: 'desktop' }, maxNreShare: 0, secondSourceRival: 'amb',
    titleRu: 'IBM PC/AT (Intel 80286, 6 МГц)', titleEn: 'IBM PC/AT (Intel 80286 @ 6 MHz)',
    descRu: 'IBM снова требует второго поставщика: серийный 16-битный CPU с защищённым режимом, лицензия AMB обязательна.',
    descEn: 'IBM again demands a second source: a serial 16-bit protected-mode CPU, AMB licence mandatory.',
  },
  {
    id: 'compaq_386_1986', clientId: 'oem_pc', kind: 'fixed', yearOpen: 1985.9, windowDays: 450, devDays: 600, durationDays: 1460, unitsTotal: 1_000_000,
    req: { minPerf: 4.5, maxPower: 4, maxTemp: 80, maxPrice: 850, pkgClass: 'desktop' }, maxNreShare: 0,
    titleRu: 'Compaq Deskpro 386 (Intel 80386DX-16)', titleEn: 'Compaq Deskpro 386 (80386DX-16)',
    descRu: 'Compaq обходит IBM и первой выпускает ПК на 32-битном процессоре. Нужен быстрый серийный чип.',
    descEn: 'Compaq beats IBM to the first 32-bit PC. Needs a fast serial chip.',
  },
  {
    id: 'gameboy_1987', clientId: 'nintendu', kind: 'fixed', yearOpen: 1987.3, windowDays: 500, devDays: 600, durationDays: 2190, unitsTotal: 10_000_000,
    req: { minPerf: 0.6, maxPower: 0.8, maxTemp: 70, maxPrice: 26, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Nintendo Game Boy (Sharp LR35902)', titleEn: 'Nintendo Game Boy (Sharp LR35902)',
    descRu: 'Портативная консоль на четырёх пальчиковых батарейках: важны ватты и цена, а не скорость.',
    descEn: 'A handheld on four AA batteries: watts and price matter, not speed.',
  },
  {
    id: 'n64_1994', clientId: 'nintendu', kind: 'fixed', yearOpen: 1994.0, windowDays: 540, devDays: 800, durationDays: 2190, unitsTotal: 20_000_000,
    req: { minPerf: 110, maxPower: 2.5, maxTemp: 78, maxPrice: 92, pkgClass: 'any', needFpu: true }, maxNreShare: 0,
    titleRu: 'Nintendo 64 (NEC VR4300, 93,75 МГц)', titleEn: 'Nintendo 64 (NEC VR4300 @ 93.75 MHz)',
    descRu: 'Дешёвый 64-битный RISC с FPU для 3D-консоли, серийная поставка без NRE.',
    descEn: 'A cheap 64-bit RISC with FPU for a 3D console; serial supply, no NRE.',
  },
  {
    id: 'dreamcast_1997', clientId: 'sega', kind: 'fixed', yearOpen: 1997.2, windowDays: 500, devDays: 640, durationDays: 1460, unitsTotal: 8_000_000,
    req: { minPerf: 330, maxPower: 2.0, maxTemp: 78, maxPrice: 85, pkgClass: 'any', needFpu: true }, maxNreShare: 0,
    titleRu: 'Sega Dreamcast (Hitachi SH-4, 200 МГц)', titleEn: 'Sega Dreamcast (Hitachi SH-4 @ 200 MHz)',
    descRu: 'Холодный RISC с мощным FPU (1,4 GFLOPS) для последней консоли Sega.',
    descEn: 'A cool RISC with a strong FPU (1.4 GFLOPS) for Sega\'s last console.',
  },
  {
    id: 'gamecube_1999', clientId: 'nintendu', kind: 'semi_custom', yearOpen: 1999.3, windowDays: 540, devDays: 900, durationDays: 2190, unitsTotal: 20_000_000,
    req: { minPerf: 1100, maxPower: 5, maxTemp: 80, maxPrice: 100, pkgClass: 'any', needFpu: true }, maxNreShare: 0.4,
    titleRu: 'Nintendo GameCube (IBM Gekko, 485 МГц)', titleEn: 'Nintendo GameCube (IBM Gekko @ 485 MHz)',
    descRu: 'Заказная доработка PowerPC 750 с SIMD для игр, до 40 % NRE авансом.',
    descEn: 'A custom PowerPC 750 with game SIMD, up to 40% NRE upfront.',
  },
  {
    id: 'xbox_2000', clientId: 'xboks', kind: 'fixed', yearOpen: 2000.0, windowDays: 480, devDays: 640, durationDays: 1825, unitsTotal: 20_000_000,
    req: { minPerf: 2000, maxPower: 25, maxTemp: 82, maxPrice: 120, pkgClass: 'any', needFpu: true }, maxNreShare: 0,
    titleRu: 'Microsoft Xbox (Pentium III 733 МГц)', titleEn: 'Microsoft Xbox (Pentium III @ 733 MHz)',
    descRu: 'Microsoft строит консоль из ПК-компонентов: нужен серийный x86-класс по низкой цене.',
    descEn: 'Microsoft builds a console from PC parts: a serial x86-class chip at a low price.',
  },
  {
    id: 'ps3_cell_2001', clientId: 'sany', kind: 'semi_custom', yearOpen: 2001.2, windowDays: 540, devDays: 1700, durationDays: 2190, unitsTotal: 30_000_000,
    req: { minPerf: 12000, maxPower: 110, maxTemp: 85, maxPrice: 390, pkgClass: 'desktop', needFpu: true, minCores: 2 }, maxNreShare: 0.6,
    titleRu: 'Sony PlayStation 3 (Cell Broadband Engine)', titleEn: 'Sony PlayStation 3 (Cell Broadband Engine)',
    descRu: 'Альянс STI: многоядерный векторный процессор на 3,2 ГГц, самый дорогой заказ эпохи (до 60 % NRE).',
    descEn: 'The STI alliance: a 3.2 GHz many-core vector CPU, the costliest order of its era (up to 60% NRE).',
  },
  {
    id: 'wii_2004', clientId: 'nintendu', kind: 'fixed', yearOpen: 2004.6, windowDays: 500, devDays: 640, durationDays: 2190, unitsTotal: 40_000_000,
    req: { minPerf: 1500, maxPower: 5, maxTemp: 78, maxPrice: 52, pkgClass: 'any', needFpu: true }, maxNreShare: 0,
    titleRu: 'Nintendo Wii (IBM Broadway, 729 МГц)', titleEn: 'Nintendo Wii (IBM Broadway @ 729 MHz)',
    descRu: 'Nintendo делает ставку не на мощность, а на цену и холодный чип в маленьком корпусе.',
    descEn: 'Nintendo bets on price and a cool chip in a small box, not on power.',
  },
  {
    id: 'iphone_2005', clientId: 'appel', kind: 'fixed', yearOpen: 2005.6, windowDays: 450, devDays: 560, durationDays: 1460, unitsTotal: 25_000_000,
    req: { minPerf: 450, maxPower: 0.6, maxTemp: 70, maxPrice: 24, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Apple iPhone (Samsung ARM11, 412 МГц)', titleEn: 'Apple iPhone (Samsung ARM11 @ 412 MHz)',
    descRu: 'Секретный проект Purple: процессор для телефона, где каждый милливатт на счету.',
    descEn: 'Secret Project Purple: a phone processor where every milliwatt counts.',
  },
  {
    id: 'ps4_2011', clientId: 'sany', kind: 'semi_custom', yearOpen: 2011.0, windowDays: 540, devDays: 1000, durationDays: 2555, unitsTotal: 60_000_000,
    req: { minPerf: 25000, maxPower: 110, maxTemp: 85, maxPrice: 150, pkgClass: 'any', minCores: 8, needFpu: true, needIgpu: true }, maxNreShare: 0.5,
    titleRu: 'Sony PlayStation 4 (AMD Jaguar 8C APU)', titleEn: 'Sony PlayStation 4 (8-core Jaguar APU)',
    descRu: 'Восьмиядерный APU с мощной графикой на одном кристалле, до 50 % NRE.',
    descEn: 'An eight-core APU with strong on-die graphics, up to 50% NRE.',
  },
  {
    id: 'switch_2015', clientId: 'nintendu', kind: 'fixed', yearOpen: 2015.3, windowDays: 500, devDays: 700, durationDays: 2190, unitsTotal: 40_000_000,
    req: { minPerf: 15000, maxPower: 12, maxTemp: 80, maxPrice: 57, pkgClass: 'compact', minCores: 4, needIgpu: true }, maxNreShare: 0,
    titleRu: 'Nintendo Switch (Nvidia Tegra X1)', titleEn: 'Nintendo Switch (Nvidia Tegra X1)',
    descRu: 'Гибридная консоль: готовый мобильный SoC с iGPU, серийная поставка без NRE.',
    descEn: 'A hybrid console: an off-the-shelf mobile SoC with iGPU, serial supply, no NRE.',
  },
];

export const CONTRACT_ARCHIVE_LIMIT = 40;
export const TENDER_MAX_OPEN = 4;

/** Titles / descriptions of generated (non-historical) tenders by client. */
export const PROC_TITLE: Record<string, [string, string]> = {
  oem_pc: ['CPU для массовых ПК', 'Mainstream PC CPU supply'],
  industrial: ['Контроллеры промавтоматики', 'Industrial automation controllers'],
  automotors: ['Автомобильные ЭБУ', 'Automotive ECU supply'],
  aerospace: ['Бортовая авионика (рад-стойкая)', 'Rad-hard avionics'],
  cloud_dc: ['Серверные CPU для ЦОД', 'Data-center server CPUs'],
};

export const PROC_DESC: Record<string, [string, string]> = {
  oem_pc: ['Сборщик ПК ищет поставщика CPU для массовой линейки на 4 года.', 'A PC maker needs a CPU supplier for its mainstream line for 4 years.'],
  industrial: ['Производитель ПЛК и станков с ЧПУ закупает проверенный экономичный чип.', 'A PLC / CNC maker buys a proven, low-power chip.'],
  automotors: ['Автоконцерн закупает контроллеры двигателя и бортовой электроники на 5 лет: важны цена и надёжность.', 'A carmaker buys engine and body controllers for 5 years: price and reliability matter.'],
  aerospace: ['Малая серия рад-стойких бортовых процессоров, оплата «себестоимость + маржа».', 'A small batch of rad-hard flight processors, paid cost-plus.'],
  cloud_dc: ['Облачный провайдер закупает серверные процессоры для новых ЦОД.', 'A cloud provider buys server CPUs for new data centers.'],
};

