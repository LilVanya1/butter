import type { SegmentDef } from './types';

export const SEGMENTS: SegmentDef[] = [
  {"id":"high","name":"High-end","nameRu":"Флагманы","share":0.06,"anchor":[[1971,1],[2030,1]],"elast":0.9,"perfRel":1,"powHalf":400,"perfExp":1.6},
  {"id":"mid","name":"Mid-range","nameRu":"Средний класс","share":0.24,"anchor":[[1971,0.3],[1995,0.32],[2022,0.5],[2030,0.5]],"elast":1.4,"perfRel":0.55,"powHalf":150,"perfExp":1.15},
  {"id":"low","name":"Budget","nameRu":"Бюджетный","share":0.4,"anchor":[[1971,0.08],[1995,0.1],[2022,0.22],[2030,0.22]],"elast":2.1,"perfRel":0.25,"powHalf":60,"perfExp":0.8},
  {"id":"emb","name":"Industrial/Embedded","nameRu":"Промышленный/встраиваемый","share":0.3,"anchor":[[1971,0.03],[1995,0.03],[2022,0.05],[2030,0.05]],"elast":1.8,"perfRel":0.08,"powHalf":4,"perfExp":0.6}
];

export const PRICE_REF: [number, number][] = [[1971,500],[1978,1400],[1985,1700],[1993,2200],[2000,1700],[2007,1600],[2015,1100],[2022,800],[2030,800]];

export { FRONTIER } from './frontier';
