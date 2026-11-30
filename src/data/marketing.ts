import type { MarketingTier } from './types';

export const MARKETING: MarketingTier[] = [
  {"id":"flyers","year":1971,"cost":250000,"days":30,"boost":0.08,"brand":1,"name":"Trade flyers","nameRu":"Листовки для дилеров"},
  {"id":"press","year":1971,"cost":1000000,"days":45,"boost":0.15,"brand":3,"name":"Trade press ads","nameRu":"Реклама в отраслевой прессе"},
  {"id":"expo","year":1976,"cost":3000000,"days":60,"boost":0.25,"brand":5,"name":"Trade show booth","nameRu":"Стенд на выставке"},
  {"id":"tv","year":1984,"cost":10000000,"days":90,"boost":0.38,"brand":8,"name":"TV commercials","nameRu":"Реклама на ТВ"},
  {"id":"web","year":1997,"cost":30000000,"days":120,"boost":0.5,"brand":11,"name":"Internet campaign","nameRu":"Интернет-кампания"},
  {"id":"global","year":2005,"cost":100000000,"days":180,"boost":0.7,"brand":16,"name":"Global brand campaign","nameRu":"Глобальная бренд-кампания"}
];
