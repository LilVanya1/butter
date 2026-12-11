import type { X86Event, X86Route } from './types';

export const X86_EVENTS: X86Event[] = [
  {"id":"ibnpc","y":1981,"m":8,"d":12,"lvl":1.8,"dem":{"mid":1.3,"high":1.2},"days":720,"replaces":1981},
  {"id":"second","y":1982,"m":2,"lvl":2,"joins":"amb"},
  {"id":"clones386","y":1986,"m":9,"d":9,"lvl":4},
  {"id":"wintel","y":1990,"m":5,"d":22,"lvl":5,"dem":{"mid":1.15,"low":1.1},"days":540},
  {"id":"win95","y":1995,"m":8,"d":24,"lvl":5.5,"dem":{"mid":1.25,"low":1.2},"days":540,"replaces":1995}
];

export const X86_ROUTES: X86Route[] = [
  {"id":"second","from":1981.5833333333333,"to":1986,"fee":60000000,"royalty":0.06,"share":0.6,"needs":"ibnpc"},
  {"id":"clone","from":1988,"to":1996,"fee":25000000,"royalty":0,"share":0.5,"legalM":1500000},
  {"id":"buy","from":1996,"to":2000,"fee":300000000,"royalty":0,"share":0.6}
];

export const X86_CLOSED = 2000;
