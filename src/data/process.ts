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
export const PROCS: ProcTech[] = [
  { id: 'cu', name: 'Copper interconnect', nameRu: 'Медные межсоединения', year: 1998, cost: 150e6, days: 240, minNode: 10, maxNm: 250, minNm: 180, fm: 1.08,
    desc: 'Частота ×1,08 на 250–180 нм; нужна для 130 нм', descEn: 'Clock ×1.08 on 250–180 nm; required for 130 nm', src: 'IBM CMOS-7S, 1997–98' },
  { id: 'lowk', name: 'Low-κ dielectric', nameRu: 'Диэлектрик low-κ', year: 2003, cost: 120e6, days: 220, req: 'cu', minNode: 12, maxNm: 130, minNm: 90, fm: 1.05, pm: 0.95,
    desc: 'Частота ×1,05, мощность ×0,95 на 130–90 нм; нужен для 65 нм', descEn: 'Clock ×1.05, power ×0.95 on 130–90 nm; required for 65 nm', src: '90 nm, 2003–04' },
  { id: 'imm', name: '193 nm immersion', nameRu: 'Иммерсионная литография', year: 2007, cost: 300e6, days: 250, minNode: 15, maxNm: 0, minNm: 0,
    desc: 'Нужна для 32 нм', descEn: 'Required for 32 nm', src: 'IBM/TSMC 45 nm 2007, Intel 32 nm 2009' },
  { id: 'mpat', name: 'Multi-patterning (SADP)', nameRu: 'Многократное экспонирование', year: 2011, cost: 400e6, days: 260, req: 'imm', minNode: 16, maxNm: 0, minNm: 0,
    desc: 'Нужно для 22 нм и тоньше', descEn: 'Required for 22 nm and below', src: 'Intel 22 nm, 2012' },
  { id: 'euv', name: 'EUV lithography', nameRu: 'EUV-литография', year: 2019, cost: 1.2e9, days: 320, req: 'mpat', minNode: 20, maxNm: 7, minNm: 0,
    desc: 'Дефектность ×0,85 на 7 нм и тоньше; нужна для 5 нм', descEn: 'Defect density ×0.85 on 7 nm and below; required for 5 nm', src: 'Samsung 7LPP, TSMC N7+ 2019' },
  { id: 'bspd', name: 'Backside power delivery', nameRu: 'Питание с обратной стороны', year: 2025, cost: 900e6, days: 300, req: 'euv', minNode: 22, maxNm: 2, minNm: 0, fm: 1.06, pm: 0.94,
    desc: 'Частота ×1,06, мощность ×0,94 на 2 нм и тоньше; нужно для 1,4 нм', descEn: 'Clock ×1.06, power ×0.94 on 2 nm and below; required for 1.4 nm', src: 'Intel 18A PowerVia 2025, TSMC A16 2026' },
];
