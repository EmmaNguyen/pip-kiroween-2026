/** Any reading can be missing: a phone has no soil sensor, an indoor setup has no weather. */
export interface PlantReadings {
  mock: boolean;
  soil_percent: number | null;
  humidity_rh: number | null;
  temp_c: number | null;
  soil_mv: number | null;
  /** Share of green among green + yellow/brown pixels (0-100), from the phone camera. */
  leaf_health?: number | null;
}

export interface HistoryPoint extends PlantReadings {
  t: number;
}
