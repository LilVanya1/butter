import type { HistChipInput } from './types';

/**
 * T-30 (B14): faster speed grades of a chip already on sale, released as separate parts with their own list price.
 * Appended after every other list so the `hist` index of older chips (stored in saves) does not move.
 * Sources: Intel Solutions Jul/Aug 1985 «80286 Workhorses: Twice As Fast» (80286-10 $155, 80286-12 $260, 100 pcs);
 * Intel Solutions May/Jun 1987 «The 32-Bit Computing Engine Full Speed Ahead» (386DX-20, $599, 100 pcs; Feb 1987);
 * Intel «Technical Specifications» (80286: 6/8/10/12.5 MHz; 386DX: 16/20/25/33 MHz).
 */
export const CHIPS_GRADES: HistChipInput[] = [
  {"co":"intol","y":1985,"m":7,"name":"80286-12","ref":"Intel 80286-12 (12.5 MHz)","nm":1500,"T":134000,"die":49,"mhz":12.5,"cores":1,"thr":1,"l1":0,"l2":0,"l3":0,"tdp":3.3,"price":260,"seg":"mid","flags":"","src":"Intel_80286"},
  {"co":"intol","y":1987,"m":2,"name":"386DX-20","ref":"Intel 80386DX-20","nm":1500,"T":275000,"die":104,"mhz":20,"cores":1,"thr":1,"l1":0,"l2":0,"l3":0,"tdp":2.2,"price":599,"seg":"high","flags":"","src":"I386"},
];
