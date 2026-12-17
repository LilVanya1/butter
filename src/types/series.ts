export interface Lineup {
  id: number;
  name: string;
  formerNames?: string[];
}

export interface Series {
  id: number;
  name: string;
  lineId?: number;
  template: string;
  nextN: number;
  step: number;
  founded: number;
  /** 0..100 series reputation; neutral 50 on start, active mechanics added in Phase 3 */
  rep: number;
  archived?: boolean;
  formerNames?: string[];
  /** System bucket created during 6→7 migration for legacy products without a brand string */
  system?: 'none';
}

export interface PricePlanPoint {
  day: number;
  price: number;
}

export interface SeriesPlanItem {
  id: number;
  seriesId: number;
  date: number;
  name: string;
  node?: string;
  targetMhz?: number;
  note?: string;
  projectId?: number;
  done?: boolean;
}

export type LifecycleStage = 'launch' | 'growth' | 'peak' | 'decline' | 'eol';
