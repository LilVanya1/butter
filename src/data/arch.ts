import type { ArchTech } from './types';

export const ARCH: ArchTech[] = [
  {"id":"bp","year":1986,"ipc":1.5,"reqT":600000,"cost":5000000,"days":170,"name":"Pipelining & Branch Prediction","nameRu":"Конвейер и предсказание переходов","desc":"Инструкция почти каждый такт (класс 486)","descEn":"Close to one instruction per clock (486-class)"},
  {"id":"ss","year":1993,"ipc":1.2,"reqT":2500000,"cost":20000000,"days":210,"req":"bp","name":"Superscalar","nameRu":"Суперскалярность","desc":"Несколько инструкций за такт","descEn":"Multiple instructions per clock"},
  {"id":"ooo","year":1995,"ipc":0.5,"reqT":3000000,"cost":60000000,"days":240,"req":"ss","name":"Out-of-Order","nameRu":"Внеочередное исполнение","desc":"Динамическое планирование","descEn":"Dynamic instruction scheduling"},
  {"id":"simd","year":1997,"ipc":0.1,"reqT":5000000,"cost":50000000,"days":210,"name":"SIMD","nameRu":"SIMD-инструкции","desc":"Векторные вычисления","descEn":"Vector processing"},
  {"id":"mc","year":2001,"ipc":0,"reqT":0,"cost":200000000,"days":240,"name":"Multi-core","nameRu":"Многоядерность","desc":"Несколько ядер на одном кристалле (POWER4, 2001)","descEn":"Several cores on one die (POWER4, 2001)"},
  {"id":"smt","year":2002,"ipc":0,"reqT":20000000,"smt":0.22,"cost":150000000,"days":250,"req":"ooo","name":"SMT","nameRu":"SMT (Hyper-threading)","desc":"Два потока на ядро (включается в проекте)","descEn":"Two threads per core (toggle in design)"},
  {"id":"x64","year":2003,"ipc":0.05,"reqT":10000000,"cost":130000000,"days":230,"name":"64-bit","nameRu":"64-битная адресация","desc":"Больше памяти","descEn":"Larger address space"},
  {"id":"soc","year":2010,"ipc":0.05,"reqT":10000000,"pow":-0.1,"cost":380000000,"days":270,"name":"System on Chip","nameRu":"Система на кристалле","desc":"−10% энергопотребления","descEn":"−10% power"},
  {"id":"het","year":2018,"ipc":0.15,"reqT":100000000,"pow":-0.08,"cost":900000000,"days":310,"req":"soc","name":"Heterogeneous","nameRu":"Гетерогенные ядра","desc":"Ускорители и big.LITTLE","descEn":"Accelerators & big.LITTLE"}
];
