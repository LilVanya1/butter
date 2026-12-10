import type { HistTenderDef } from '../types/contracts';

/**
 * 0.0.5b: second set of historical tenders — calculators, arcade boards, home computers, handhelds, phones,
 * set-top boxes, networking, HPC, military and IoT. Volumes are in the game's world-demand scale (`DEMAND`, 2–4× below
 * real shipments, like the first set) and never take more than ~25 % of world demand per day. Prices are in
 * `contract-prices.ts`.
 */
export const HIST_TENDERS_EXTRA: HistTenderDef[] = [
  {
    id: 'casio_calc_1974', clientId: 'casio', kind: 'fixed', yearOpen: 1974.3, windowDays: 420, devDays: 300, durationDays: 1460, unitsTotal: 300_000,
    req: { minPerf: 0.05, maxPower: 0.8, maxTemp: 70, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Карманные калькуляторы Casio / Sharp (класс TMS1000)', titleEn: 'Casio / Sharp pocket calculators (TMS1000 class)',
    descRu: 'Дешёвый 4-битный однокристальный контроллер для калькуляторов и игрушек.', descEn: 'A cheap 4-bit single-chip controller for calculators and toys.',
  },
  {
    id: 'trs80_1977', clientId: 'tandy', kind: 'fixed', yearOpen: 1977.4, windowDays: 420, devDays: 360, durationDays: 1460, unitsTotal: 120_000,
    req: { minPerf: 0.22, maxPower: 1.6, maxTemp: 76, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Tandy TRS-80 Model I (Zilog Z80)', titleEn: 'Tandy TRS-80 Model I (Zilog Z80)',
    descRu: 'Готовый 8-битный процессор для первого массового ПК сети RadioShack.', descEn: 'An off-the-shelf 8-bit CPU for RadioShack’s first mass-market PC.',
  },
  {
    id: 'spaceinv_1978', clientId: 'taito', kind: 'fixed', yearOpen: 1978.3, windowDays: 360, devDays: 300, durationDays: 1095, unitsTotal: 150_000,
    req: { minPerf: 0.25, maxPower: 2.5, maxTemp: 78, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Аркада Taito Space Invaders (Intel 8080)', titleEn: 'Taito Space Invaders arcade board (Intel 8080)',
    descRu: 'Платы игровых автоматов: 8-битный CPU, поставка партиями под бум аркад.', descEn: 'Arcade boards: an 8-bit CPU shipped in lots for the arcade boom.',
  },
  {
    id: 'atari_800_1979', clientId: 'atarri', kind: 'fixed', yearOpen: 1979.0, windowDays: 420, devDays: 420, durationDays: 1460, unitsTotal: 600_000,
    req: { minPerf: 0.5, maxPower: 1.8, maxTemp: 78, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Atari 400 / 800 (6502B «SALLY»)', titleEn: 'Atari 400 / 800 (6502B “SALLY”)',
    descRu: 'Домашний компьютер Atari: 8-битный CPU на 1,79 МГц.', descEn: 'Atari’s home computer: an 8-bit CPU at 1.79 MHz.',
  },
  {
    id: 'bosch_motronic_1979', clientId: 'bosch', kind: 'fixed', yearOpen: 1979.6, windowDays: 480, devDays: 450, durationDays: 1825, unitsTotal: 300_000,
    req: { minPerf: 0.3, maxPower: 1.6, maxTemp: 80, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Bosch Motronic — цифровой впрыск (класс 8048/8051)', titleEn: 'Bosch Motronic digital injection (8048/8051 class)',
    descRu: 'Первый серийный цифровой блок впрыска и зажигания (BMW 732i): дешёвый надёжный контроллер.', descEn: 'The first series digital injection/ignition unit (BMW 732i): a cheap, reliable controller.',
  },
  {
    id: 'pacman_1980', clientId: 'taito', kind: 'fixed', yearOpen: 1980.3, windowDays: 360, devDays: 300, durationDays: 1095, unitsTotal: 200_000,
    req: { minPerf: 0.4, maxPower: 1.8, maxTemp: 78, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Аркада Namco / Midway Pac-Man (Z80)', titleEn: 'Namco / Midway Pac-Man arcade board (Z80)',
    descRu: 'Самый массовый игровой автомат эпохи: Z80 на 3 МГц.', descEn: 'The best-selling arcade cabinet of its era: a 3 MHz Z80.',
  },
  {
    id: 'zx_spectrum_1982', clientId: 'sinclair', kind: 'fixed', yearOpen: 1982.0, windowDays: 420, devDays: 360, durationDays: 1460, unitsTotal: 1_200_000,
    req: { minPerf: 0.45, maxPower: 1.6, maxTemp: 78, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Sinclair ZX Spectrum (Z80A)', titleEn: 'Sinclair ZX Spectrum (Z80A)',
    descRu: 'Самый дешёвый домашний компьютер Европы: каждый цент в цене процессора на счету.', descEn: 'Europe’s cheapest home computer: every cent of the CPU price counts.',
  },
  {
    id: 'mil_1750a_1982', clientId: 'dod', kind: 'cost_plus', yearOpen: 1982.5, windowDays: 540, devDays: 700, durationDays: 1825, unitsTotal: 3_000,
    req: { minPerf: 0.8, maxPower: 3, maxTemp: 64, pkgClass: 'compact' }, costPlusMargin: 0.1, maxNreShare: 0.5,
    titleRu: 'Авионика по MIL-STD-1750A (F-16, ракеты)', titleEn: 'MIL-STD-1750A avionics (F-16, missiles)',
    descRu: 'Военный 16-битный процессор: малая серия, приёмка каждого чипа, оплата «затраты + 10 %».', descEn: 'A military 16-bit processor: small lots, per-chip acceptance testing, paid cost + 10%.',
  },
  {
    id: 'amiga_1985', clientId: 'commodore', kind: 'fixed', yearOpen: 1984.8, windowDays: 420, devDays: 420, durationDays: 1825, unitsTotal: 1_200_000,
    req: { minPerf: 1.1, maxPower: 2.5, maxTemp: 78, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Commodore Amiga 1000 / 500 (Motorola 68000)', titleEn: 'Commodore Amiga 1000 / 500 (Motorola 68000)',
    descRu: 'Мультимедийный домашний компьютер: 16/32-битный CPU на 7 МГц.', descEn: 'A multimedia home computer: a 16/32-bit CPU at 7 MHz.',
  },
  {
    id: 'cisco_1994', clientId: 'cisco', kind: 'fixed', yearOpen: 1994.2, windowDays: 420, devDays: 600, durationDays: 1460, unitsTotal: 400_000,
    req: { minPerf: 70, maxPower: 8, maxTemp: 80, pkgClass: 'any' }, maxNreShare: 0,
    titleRu: 'Маршрутизаторы Cisco 4500 / 7200 (MIPS R4600)', titleEn: 'Cisco 4500 / 7200 routers (MIPS R4600)',
    descRu: 'Сетевое оборудование: быстрый экономичный RISC без FPU.', descEn: 'Network gear: a fast, frugal RISC without an FPU.',
  },
  {
    id: 'cray_t3e_1995', clientId: 'cray', kind: 'fixed', yearOpen: 1995.3, windowDays: 420, devDays: 600, durationDays: 1095, unitsTotal: 40_000,
    req: { minPerf: 450, maxPower: 50, maxTemp: 80, pkgClass: 'server', needFpu: true }, maxNreShare: 0,
    titleRu: 'Суперкомпьютер Cray T3E (DEC Alpha 21164)', titleEn: 'Cray T3E supercomputer (DEC Alpha 21164)',
    descRu: 'Тысячи самых быстрых CPU с FPU для массивно-параллельной машины.', descEn: 'Thousands of the fastest FPU CPUs for a massively parallel machine.',
  },
  {
    id: 'palm_pilot_1996', clientId: 'palm', kind: 'fixed', yearOpen: 1995.8, windowDays: 420, devDays: 480, durationDays: 1460, unitsTotal: 1_500_000,
    req: { minPerf: 2.2, maxPower: 0.5, maxTemp: 70, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'КПК Palm Pilot (Motorola DragonBall 68328)', titleEn: 'Palm Pilot PDA (Motorola DragonBall 68328)',
    descRu: 'Карманный компьютер на батарейках: важны милливатты, а не мегагерцы.', descEn: 'A battery-powered pocket computer: milliwatts matter, not megahertz.',
  },
  {
    id: 'directv_stb_1996', clientId: 'directv', kind: 'fixed', yearOpen: 1996.0, windowDays: 420, devDays: 480, durationDays: 1460, unitsTotal: 2_500_000,
    req: { minPerf: 30, maxPower: 2.5, maxTemp: 76, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Спутниковые ресиверы DirecTV', titleEn: 'DirecTV satellite set-top boxes',
    descRu: 'Встраиваемый CPU для приставки к телевизору: дёшево, тихо, без вентилятора.', descEn: 'An embedded CPU for a TV set-top box: cheap, quiet, fanless.',
  },
  {
    id: 'nokia_1997', clientId: 'nokia', kind: 'fixed', yearOpen: 1997.3, windowDays: 420, devDays: 540, durationDays: 1460, unitsTotal: 8_000_000,
    req: { minPerf: 10, maxPower: 0.5, maxTemp: 70, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Телефоны Nokia GSM (ядро ARM7TDMI)', titleEn: 'Nokia GSM handsets (ARM7TDMI core)',
    descRu: 'Мобильный телефон: процессор, который неделю живёт от батарейки.', descEn: 'A mobile phone: a processor that lasts a week on a battery.',
  },
  {
    id: 'ipod_2001', clientId: 'appel', kind: 'fixed', yearOpen: 2001.0, windowDays: 360, devDays: 420, durationDays: 1460, unitsTotal: 3_000_000,
    req: { minPerf: 120, maxPower: 0.6, maxTemp: 70, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Apple iPod (PortalPlayer PP5002, 2×ARM7)', titleEn: 'Apple iPod (PortalPlayer PP5002, 2×ARM7)',
    descRu: 'Плеер в кармане: экономичный SoC для декодирования музыки.', descEn: 'A pocket music player: a frugal SoC that decodes music.',
  },
  {
    id: 'ds_2004', clientId: 'nintendu', kind: 'fixed', yearOpen: 2003.5, windowDays: 420, devDays: 600, durationDays: 2190, unitsTotal: 140_000_000,
    req: { minPerf: 60, maxPower: 0.6, maxTemp: 72, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Nintendo DS (ARM946E + ARM7)', titleEn: 'Nintendo DS (ARM946E + ARM7)',
    descRu: 'Портативная консоль с двумя экранами: недорогой экономичный ARM.', descEn: 'A dual-screen handheld: an inexpensive, frugal ARM.',
  },
  {
    id: 'kindle_2007', clientId: 'amazon', kind: 'fixed', yearOpen: 2007.0, windowDays: 420, devDays: 540, durationDays: 1460, unitsTotal: 3_000_000,
    req: { minPerf: 450, maxPower: 0.8, maxTemp: 70, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Amazon Kindle (Freescale i.MX31)', titleEn: 'Amazon Kindle (Freescale i.MX31)',
    descRu: 'Электронная книга: прикладной процессор, который неделями живёт от батареи.', descEn: 'An e-reader: an application processor that lasts weeks on a battery.',
  },
  {
    id: 'smart_tv_2010', clientId: 'samsung', kind: 'fixed', yearOpen: 2010.3, windowDays: 420, devDays: 600, durationDays: 1460, unitsTotal: 15_000_000,
    req: { minPerf: 4000, maxPower: 4, maxTemp: 76, pkgClass: 'compact', minCores: 2, needIgpu: true }, maxNreShare: 0,
    titleRu: 'Samsung Smart TV (2×Cortex-A9 + iGPU)', titleEn: 'Samsung Smart TV (2×Cortex-A9 + iGPU)',
    descRu: 'SoC для «умного» телевизора: два ядра и встроенная графика за копейки.', descEn: 'A smart-TV SoC: two cores and on-die graphics for pennies.',
  },
  {
    id: 'raspberry_pi_2012', clientId: 'rpi', kind: 'fixed', yearOpen: 2011.7, windowDays: 360, devDays: 420, durationDays: 1460, unitsTotal: 4_000_000,
    req: { minPerf: 700, maxPower: 1.5, maxTemp: 76, pkgClass: 'compact', needIgpu: true }, maxNreShare: 0,
    titleRu: 'Raspberry Pi (Broadcom BCM2835)', titleEn: 'Raspberry Pi (Broadcom BCM2835)',
    descRu: 'Компьютер за $35 для школ: SoC с графикой по цене чашки кофе.', descEn: 'A $35 computer for schools: an SoC with graphics for the price of a coffee.',
  },
  {
    id: 'xbox_one_2012', clientId: 'xboks', kind: 'semi_custom', yearOpen: 2011.4, windowDays: 540, devDays: 1000, durationDays: 2555, unitsTotal: 50_000_000,
    req: { minPerf: 25000, maxPower: 115, maxTemp: 85, pkgClass: 'any', minCores: 8, needFpu: true, needIgpu: true }, maxNreShare: 0.5,
    titleRu: 'Microsoft Xbox One (AMD Jaguar 8C APU)', titleEn: 'Microsoft Xbox One (8-core Jaguar APU)',
    descRu: 'Заказной восьмиядерный APU с ESRAM, до 50 % NRE.', descEn: 'A custom eight-core APU with ESRAM, up to 50% NRE.',
  },
  {
    id: 'iot_2016', clientId: 'amazon', kind: 'fixed', yearOpen: 2015.8, windowDays: 420, devDays: 480, durationDays: 1460, unitsTotal: 40_000_000,
    req: { minPerf: 1200, maxPower: 1, maxTemp: 76, pkgClass: 'compact' }, maxNreShare: 0,
    titleRu: 'Умные колонки Echo Dot и умный дом', titleEn: 'Echo Dot smart speakers and smart home',
    descRu: 'IoT-процессор за пару долларов: огромный тираж, крошечная маржа.', descEn: 'An IoT processor for a couple of dollars: huge volume, tiny margin.',
  },
  {
    id: 'exascale_2019', clientId: 'cray', kind: 'fixed', yearOpen: 2019.3, windowDays: 420, devDays: 700, durationDays: 1095, unitsTotal: 30_000,
    req: { minPerf: 600_000, maxPower: 280, maxTemp: 85, pkgClass: 'server', minCores: 32, needFpu: true }, maxNreShare: 0,
    titleRu: 'Эксафлопсные машины DOE: Frontier / El Capitan (AMD EPYC)', titleEn: 'DOE exascale: Frontier / El Capitan (AMD EPYC)',
    descRu: 'Десятки тысяч серверных CPU для национальных лабораторий США.', descEn: 'Tens of thousands of server CPUs for US national labs.',
  },
  {
    id: 'nasa_hpsc_2022', clientId: 'aerospace', kind: 'cost_plus', yearOpen: 2022.6, windowDays: 540, devDays: 900, durationDays: 1825, unitsTotal: 1_000,
    req: { minPerf: 15_000, maxPower: 12, maxTemp: 70, pkgClass: 'any', needFpu: true }, costPlusMargin: 0.1, maxNreShare: 0.5,
    titleRu: 'NASA HPSC — бортовой RISC-V (Microchip, $50 млн)', titleEn: 'NASA HPSC rad-tolerant RISC-V (Microchip, $50M)',
    descRu: 'Многоядерный космический процессор в 100 раз быстрее RAD750: «затраты + 10 %» и NRE.', descEn: 'A multicore space processor 100× a RAD750: cost + 10% and NRE.',
  },
];
