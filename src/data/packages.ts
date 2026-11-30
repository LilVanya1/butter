import type { PackageTech } from './types';

export const PACKAGES: PackageTech[] = [
  {"id":"DIP","name":"DIP","year":1971,"maxArea":64,"maxPow":3,"rth":14,"cost":12,"maxCores":1,"cost0":0,"days":0},
  {"id":"PLCC","name":"PLCC","year":1982,"maxArea":130,"maxPow":8,"rth":5.5,"cost":12,"maxCores":1,"cost0":4000000,"days":150},
  {"id":"PGA","name":"PGA","year":1986,"maxArea":300,"maxPow":45,"rth":1.4,"cost":40,"maxCores":2,"cost0":12000000,"days":190},
  {"id":"BGA","name":"BGA","year":1995,"maxArea":420,"maxPow":95,"rth":0.62,"cost":18,"maxCores":8,"cost0":45000000,"days":210},
  {"id":"LGA","name":"LGA","year":2004,"maxArea":650,"maxPow":220,"rth":0.3,"cost":15,"maxCores":32,"cost0":170000000,"days":230},
  {"id":"MCM","name":"MCM / Chiplets","year":2012,"maxArea":1300,"maxPow":420,"rth":0.16,"cost":60,"maxCores":128,"chiplet":true,"cost0":700000000,"days":270}
];
