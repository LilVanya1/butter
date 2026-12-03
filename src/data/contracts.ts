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
];

export const CONTRACT_ARCHIVE_LIMIT = 40;
export const TENDER_MAX_OPEN = 4;
