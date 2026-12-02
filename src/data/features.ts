import type { FeatTech } from './types';

// 0.0.2b. Блоки кристалла и микроархитектурные решения. `year` — когда можно начать исследование
// (≈ начало разработки первого реального чипа: срок разработки 3–4 года), `ship` — когда он вышел. `toggle` — включается галочкой в проекте,
// иначе действует на все новые проекты автоматически. Эффекты — sim/design/features.ts.
// Источники (Wikipedia, если не указано иное):
//  cache    — Motorola 68020 (1984): 256 Б кэша инструкций, первый кэш на кристалле массового CPU.
//  cachectl — Intel 82385 (1987): внешний кэш-контроллер для 386; L2 «на плате».
//  risc     — MIPS R2000 (1986), SPARC MB86900 (1987), ARM1 (1985). Простое декодирование, конвейер,
//             больше регистров — выше IPC на транзистор; но нет совместимости с ПО для x86.
//  fpu      — 486DX (1989), 68040 (1990): FPU на кристалле. До этого — сопроцессоры 8087 (1980), 68881.
//  deeppipe — Pentium 4 Willamette (ноябрь 2000): 20 стадий, 1,5 ГГц на 180 нм против 1,0–1,1 у PIII;
//             IPC ниже (~×0,7–0,8), мощность выше. «Миф о мегагерцах» 2000–2005 (AMD PR-rating 2001).
//  imc      — AMD Athlon 64 / Opteron (2003): контроллер памяти на кристалле, латентность −30–40 %;
//             Intel — Nehalem (2008).
//  igpu     — Intel Clarkdale (январь 2010, GPU в корпусе), Sandy Bridge (2011, на кристалле), AMD Llano (2011).
export const FEATS: FeatTech[] = [
  { id: 'cache', name: 'On-chip cache', nameRu: 'Кэш на кристалле', year: 1981, ship: 1984, cost: 12e6, days: 150,
    desc: 'Открывает L1 (68020: 256 Б)', descEn: 'Unlocks L1 cache (68020: 256 B)', src: 'Motorola 68020, 1984' },
  { id: 'cachectl', name: 'Cache controller / L2', nameRu: 'Кэш-контроллер / L2', year: 1985, ship: 1987, cost: 20e6, days: 160, req: 'cache',
    desc: 'Открывает L2 (Intel 82385)', descEn: 'Unlocks L2 cache (Intel 82385)', src: 'Intel 82385, 1987' },
  { id: 'risc', name: 'RISC ISA', nameRu: 'Архитектура RISC', year: 1983, ship: 1986, cost: 40e6, days: 220, toggle: true,
    desc: 'IPC ×1,3 на транзистор, частота ×1,1; нет бонуса x86; рабочие станции и встраиваемые +', descEn: 'IPC ×1.3 per transistor, clock ×1.1; no x86 bonus; workstations and embedded +', src: 'MIPS R2000 1986, SPARC 1987' },
  { id: 'fpu', name: 'On-die FPU', nameRu: 'FPU на кристалле', year: 1986, ship: 1989, cost: 35e6, days: 200, toggle: true,
    desc: '+10 % транзисторов; с 1991 флагманы без FPU теряют спрос', descEn: '+10% transistors; from 1991 high-end chips without an FPU lose demand', src: '486DX 1989, 68040 1990' },
  { id: 'deeppipe', name: 'Hyper-pipelining', nameRu: 'Сверхдлинный конвейер', year: 1997, ship: 2000, cost: 250e6, days: 260, toggle: true,
    desc: 'Частота ×1,4, IPC ×0,72, мощность ×1,35; «миф о мегагерцах» 2000–2005', descEn: 'Clock ×1.4, IPC ×0.72, power ×1.35; megahertz myth 2000–2005', src: 'Pentium 4 Willamette, Nov 2000' },
  { id: 'imc', name: 'Integrated memory controller', nameRu: 'Контроллер памяти на кристалле', year: 2000, ship: 2003, cost: 180e6, days: 240,
    desc: 'Стена памяти ×1,3, меньше потерь от старой памяти', descEn: 'Memory wall ×1.3, smaller old-memory penalty', src: 'AMD Athlon 64 / Opteron, 2003' },
  { id: 'igpu', name: 'Integrated graphics', nameRu: 'Встроенная графика', year: 2007, ship: 2010, cost: 400e6, days: 280, toggle: true,
    desc: '25 % транзисторов; бюджетный +12 %, средний +6 % спроса', descEn: '25% of transistors; budget +12%, mid +6% demand', src: 'Intel Clarkdale 2010, Sandy Bridge 2011' },
  { id: 'nx', name: 'NX-bit / Memory Guard', nameRu: 'NX-бит / защита памяти', year: 2001, ship: 2004, cost: 120e6, days: 200,
    desc: 'Аппаратная защита от переполнения стека и вирусов (серверы +)', descEn: 'Hardware non-executable page bit and memory safety (server +)', src: 'AMD K8 / Intel XD 2004' },
  { id: 'sec', name: 'Speculation Barrier', nameRu: 'Аппаратная защита спекуляции', year: 2018, ship: 2020, cost: 550e6, days: 240, req: 'nx',
    desc: 'Защита от спекулятивных утечек (Spectre/Meltdown) без потери IPC', descEn: 'Silicon mitigations against speculative side-channels without heavy microcode penalty', src: 'Zen 3 / Cascade Lake / Golden Cove' },
  { id: 'hbm', name: 'HBM Stacked Memory', nameRu: 'Стековая память HBM', year: 2013, ship: 2015, cost: 480e6, days: 240, toggle: true,
    desc: '2.5D-интерпозер и стек HBM: ПСП ×2,2, +14 % серверы / +10 % флагманы, дороже корпус', descEn: '2.5D interposer + HBM memory: 2.2× memory bandwidth, +14% server / +10% flagship demand, package cost premium', src: 'AMD Fiji / SK Hynix HBM, 2015' },
  { id: 'npu', name: 'Neural Engine (NPU)', nameRu: 'Нейроускоритель (NPU)', year: 2016, ship: 2017, cost: 520e6, days: 230, toggle: true,
    desc: '+12 % транзисторов на ИИ-блоки: мобильные +14 % (2017+), ноутбуки +16 % (2022+), ИИ-серверы +8 %', descEn: '+12% tensor NPU transistors: mobile +14% (2017+), laptops +16% (2022+), AI servers +8%', src: 'Apple A11 Neural Engine 2017 / Hexagon NPU' },
];
