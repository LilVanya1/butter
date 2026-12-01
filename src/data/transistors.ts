import type { TransistorTech } from './types';

export const TRANSISTORS: TransistorTech[] = [
  {"id":"PMOS","name":"PMOS","year":1971,"fm":0.8,"pm":1.25,"leak":0.02,"cost":0,"days":0,"minNode":0},
  {"id":"NMOS","name":"NMOS","year":1974,"fm":1,"pm":1,"leak":0.03,"cost":3000000,"days":160,"minNode":0},
  // 0.0.2b: HMOS (Intel, 1977; 8086, 68000-класс) — короткий канал NMOS: вдвое лучше произведение скорость×мощность.
  // https://en.wikipedia.org/wiki/Depletion-load_NMOS_logic#Further_development
  {"id":"HMOS","name":"HMOS","year":1977,"fm":1.2,"pm":0.85,"leak":0.03,"cost":5000000,"days":170,"minNode":2},
  {"id":"CMOS","name":"CMOS","year":1980,"fm":1.05,"pm":0.32,"leak":0.03,"cost":8000000,"days":210,"minNode":2},
  {"id":"BiCMOS","name":"BiCMOS","year":1989,"fm":1.2,"pm":0.38,"leak":0.05,"cost":18000000,"days":230,"minNode":5,"maxNm":350},
  // 0.0.2b: SOI — боковая ветка IBM/AMD (PowerPC 1998, K8 130 нм 2003) против напряжённого кремния Intel.
  // Подложка дороже (~+10–15 %), паразитная ёмкость ниже. https://en.wikipedia.org/wiki/Silicon_on_insulator
  {"id":"SOI","name":"SOI","nameRu":"Кремний на изоляторе (SOI)","year":1998,"fm":1.2,"pm":0.27,"leak":0.07,"cost":90000000,"days":250,"minNode":11,"alt":true,"reqAny":["CMOS"],"waferMult":1.12},
  {"id":"Strained","name":"Strained Si","nameRu":"Напряж. кремний","year":2003,"fm":1.25,"pm":0.3,"leak":0.12,"cost":120000000,"days":270,"minNode":13},
  {"id":"HKMG","name":"High-K / Metal Gate","year":2007,"reqAny":["Strained","SOI"],"fm":1.3,"pm":0.24,"leak":0.06,"cost":280000000,"days":290,"minNode":15},
  {"id":"FinFET","name":"FinFET","year":2012,"fm":1.35,"pm":0.17,"leak":0.04,"cost":600000000,"days":310,"minNode":17},
  {"id":"GAA","name":"GAA (nanosheet)","year":2022,"fm":1.42,"pm":0.12,"leak":0.03,"cost":1300000000,"days":340,"minNode":22}
];
