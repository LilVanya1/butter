import type { ProcTech } from './types';

// 0.0.2b. Межсоединения и литография. Раньше всё это было «спрятано» в узлах (nodes.ts).
// Бонусы действуют только на тех узлах, где технология была выбором, а не нормой
// (fmax узлов уже откалиброван по реальным чипам). Узлы, где без неё было не обойтись, требуют её (reqProc).
// Источники (Wikipedia):
//  cu   — IBM, сентябрь 1997 (анонс), серийные PowerPC 750 на CMOS-7S в 1998; Intel — только с 130 нм (2001).
//         https://en.wikipedia.org/wiki/Copper_interconnects
//  lowk — low-κ диэлектрик (CDO/SiCOH) на 130–90 нм, 2003–2004 (Prescott, PowerPC 970FX). https://en.wikipedia.org/wiki/Low-κ_dielectric
//  imm  — 193-нм иммерсионная литография: IBM/AMD/TSMC 45 нм (2007–08), Intel — с 32 нм (2009).
//         https://en.wikipedia.org/wiki/Immersion_lithography
//  mpat — самосовмещённое двойное экспонирование (SADP): Intel 22 нм (Ivy Bridge, 2012), 14 нм.
//         https://en.wikipedia.org/wiki/Multiple_patterning
//  euv  — EUV: Samsung 7LPP и TSMC N7+ (2019), обязательно для N5 (2020). Меньше проходов многократного
//         экспонирования → ниже дефектность. https://en.wikipedia.org/wiki/Extreme_ultraviolet_lithography
//  bspd — подвод питания с обратной стороны: Intel 18A PowerVia (2025), TSMC A16 (2026).
//         https://en.wikipedia.org/wiki/Backside_power_delivery
//  ion  — ионная имплантация в серийном PMOS: Mostek, 1969–70 (MK4006, 1970: порог −1,5 В вместо −4 В и
//         транзисторы обеднённого типа на одном кристалле). На 3 мкм / HMOS это уже норма, поэтому бонус — до 6 мкм.
//         https://bitsavers.org/components/mostek/article/Mostek_MK4006P_197102.pdf ; Mostek IC Guide 1974.
//  proj — проекционный совмещатель Perkin-Elmer Micralign (1973): выход годных сложных ИС с ~10 % до 50–70 %,
//         к 1978 стал почти всеобщим, поэтому бонус — до 6 мкм (3 мкм уже откалиброван с ним). https://en.wikipedia.org/wiki/Micralign
export const PROCS: ProcTech[] = [
  { id: 'ion', name: 'Ion implantation', nameRu: 'Ионная имплантация', year: 1971, ship: 1970, cost: 1.2e6, days: 120, minNode: 0, maxNm: 10000, minNm: 6000, fm: 1.15,
    desc: 'Частота ×1,15 на 10–6 мкм (низкий порог, нагрузка обеднённого типа)', descEn: 'Clock ×1.15 on 10–6 µm (low threshold, depletion load)', src: 'Mostek MK4006, 1970' },
  { id: 'proj', name: 'Projection aligner', nameRu: 'Проекционная литография', year: 1973, ship: 1974, cost: 2.5e6, days: 150, req: 'ion', minNode: 0, maxNm: 10000, minNm: 6000, d0: 0.75,
    desc: 'Дефектность ×0,75 на 10–6 мкм: маска не касается пластины', descEn: 'Defect density ×0.75 on 10–6 µm: the mask never touches the wafer', src: 'Perkin-Elmer Micralign, 1973' },
  { id: 'cu', name: 'Copper interconnect', nameRu: 'Медные межсоединения', year: 1998, cost: 150e6, days: 240, minNode: 10, maxNm: 250, minNm: 180, fm: 1.08,
    desc: 'Частота ×1,08 на 250–180 нм; нужна для 130 нм', descEn: 'Clock ×1.08 on 250–180 nm; required for 130 nm', src: 'IBM CMOS-7S, 1997–98' },
  { id: 'lowk', name: 'Low-κ dielectric', nameRu: 'Диэлектрик low-κ', year: 2003, cost: 120e6, days: 220, req: 'cu', minNode: 12, maxNm: 130, minNm: 90, fm: 1.05, pm: 0.95,
    desc: 'Частота ×1,05, мощность ×0,95 на 130–90 нм; нужен для 65 нм', descEn: 'Clock ×1.05, power ×0.95 on 130–90 nm; required for 65 nm', src: '90 nm, 2003–04' },
  { id: 'imm', name: '193 nm immersion', nameRu: 'Иммерсионная литография', year: 2007, cost: 300e6, days: 250, minNode: 15, maxNm: 0, minNm: 0,
    desc: 'Нужна для 32 нм', descEn: 'Required for 32 nm', src: 'IBM/TSMC 45 nm 2007, Intel 32 nm 2009' },
  { id: 'mpat', name: 'Multi-patterning (SADP)', nameRu: 'Многократное экспонирование', year: 2011, cost: 400e6, days: 260, req: 'imm', minNode: 16, maxNm: 0, minNm: 0,
    desc: 'Нужно для 22 нм и тоньше', descEn: 'Required for 22 nm and below', src: 'Intel 22 nm, 2012' },
  { id: 'euv', name: 'EUV lithography', nameRu: 'EUV-литография', year: 2019, cost: 1.2e9, days: 320, req: 'mpat', minNode: 20, maxNm: 7, minNm: 0, d0: 0.85,
    desc: 'Дефектность ×0,85 на 7 нм и тоньше; нужна для 5 нм', descEn: 'Defect density ×0.85 on 7 nm and below; required for 5 nm', src: 'Samsung 7LPP, TSMC N7+ 2019' },
  { id: 'bspd', name: 'Backside power delivery', nameRu: 'Питание с обратной стороны', year: 2025, cost: 900e6, days: 300, req: 'euv', minNode: 22, maxNm: 2, minNm: 0, fm: 1.06, pm: 0.94,
    desc: 'Частота ×1,06, мощность ×0,94 на 2 нм и тоньше; нужно для 1,4 нм', descEn: 'Clock ×1.06, power ×0.94 on 2 nm and below; required for 1.4 nm', src: 'Intel 18A PowerVia 2025, TSMC A16 2026' },
];
