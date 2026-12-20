/** All coordinates and dimensions use the same linear unit. */
export interface PlacedBlock {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Relative heat per unit area, not degrees Celsius. */
  heatDensity: number;
}

export interface BlockLink {
  from: string;
  to: string;
  weight: number;
}

export interface FloorplanMetrics {
  area: number;
  wire: number;
  heat: number;
}

export interface FloorplanMeasurement extends FloorplanMetrics {
  hotspots: ReadonlyMap<string, number>;
}

export type FloorplanProfile = 'balanced' | 'area' | 'wire' | 'thermal';

/** Leaf order for the deterministic v1 slicing tree. Never trust saved area or heat. */
export interface DieLayout {
  version: 1;
  order: string[];
}
