import type { PackageTech } from './types';

export const PACKAGES: PackageTech[] = [
  {"id":"DIP","name":"DIP","year":1971,"maxArea":64,"maxPow":3,"rth":14,"cost":12,"maxCores":1,"cost0":0,"days":0},
  {"id":"PLCC","name":"PLCC","year":1982,"maxArea":130,"maxPow":8,"rth":5.5,"cost":12,"maxCores":1,"cost0":4000000,"days":150},
  {"id":"PGA","name":"PGA","year":1982,"maxArea":300,"maxPow":45,"rth":1.4,"cost":40,"maxCores":2,"cost0":12000000,"days":190},
  {"id":"BGA","name":"BGA","year":1995,"maxArea":420,"maxPow":95,"rth":0.62,"cost":18,"maxCores":8,"cost0":45000000,"days":210},
  // 0.0.2b: flip-chip (FC-PGA, Pentium III Coppermine 1999; P4 до 115 Вт) — кристалл к теплоотводу напрямую.
  {"id":"FC","name":"Flip-chip (FC-PGA)","year":1999,"maxArea":500,"maxPow":130,"rth":0.45,"cost":20,"maxCores":16,"cost0":80000000,"days":220},
  {"id":"LGA","name":"LGA","year":2004,"maxArea":650,"maxPow":220,"rth":0.3,"cost":15,"maxCores":32,"cost0":170000000,"days":230},
  {"id":"MCM","name":"MCM / Chiplets","year":2012,"maxArea":1300,"maxPow":420,"rth":0.16,"cost":60,"maxCores":128,"chiplet":true,"cost0":700000000,"days":270},
  // 0.0.2b: 3D-упаковка, гибридное соединение (AMD 5800X3D V-Cache, 2022): L3 на отдельном кристалле сверху.
  {"id":"3D","name":"3D stacking (hybrid bond)","year":2022,"maxArea":1600,"maxPow":450,"rth":0.15,"cost":95,"maxCores":192,"chiplet":true,"stackL3":true,"cost0":1200000000,"days":300}
];
