import type { PlantReadings } from "./types";

const SOIL_DRY_MV = 2800;
const SOIL_WET_MV = 1200;
const START_MS = Date.now();

/** Same formulas as firmware `sensors.cpp` (MOCK_SENSORS). */
export function simulateEsp32(now = Date.now()): PlantReadings {
  const t = (now - START_MS) / 1000;
  const soil = 32 + 12 * Math.sin(t * 0.02);
  const humidity = 65 + 8 * Math.sin(t * 0.015 + 1);
  const temp = 27 + 2.5 * Math.sin(t * 0.01 + 2);
  const soil_mv = Math.round(
    SOIL_WET_MV + (SOIL_DRY_MV - SOIL_WET_MV) * (1 - soil / 100)
  );

  return {
    mock: true,
    soil_percent: Math.round(soil * 10) / 10,
    humidity_rh: Math.round(humidity * 10) / 10,
    temp_c: Math.round(temp * 10) / 10,
    soil_mv,
  };
}

export function formatUptime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec}s`;
}
