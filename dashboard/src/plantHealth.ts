import type { PlantReadings } from "./types";

export type HealthTier = "thriving" | "okay" | "thirsty" | "stressed";

export type PlantHealth = {
  tier: HealthTier;
  /** 0-100, driven by the worst of the three readings. */
  score: number;
  label: string;
  /** Short line the plant "says" in the dialog box. */
  message: string;
  /** Care tip shown under the message. */
  tip: string;
};

export const TIER_ORDER: HealthTier[] = ["thriving", "okay", "thirsty", "stressed"];

export const TIER_LABEL: Record<HealthTier, string> = {
  thriving: "Thriving",
  okay: "Okay",
  thirsty: "Thirsty",
  stressed: "Needs care",
};

const MESSAGES: Record<HealthTier, { message: string; tip: string }> = {
  thriving: {
    message: "Yay! I feel amazing today!",
    tip: "Air and warmth are just right.",
  },
  okay: {
    message: "I'm doing fine. Thanks for checking on me!",
    tip: "Keep an eye on the water, air and warmth.",
  },
  thirsty: {
    message: "Um... could I have a little water, please?",
    tip: "Things are drying out. Check the water level and the air.",
  },
  stressed: {
    message: "Help... I'm not feeling so good...",
    tip: "Check the water, air and temperature right away.",
  },
};

/** Preset readings used by the "Simulate" switch to preview each mood. */
export const TIER_PRESETS: Record<HealthTier, Pick<PlantReadings, "soil_percent" | "humidity_rh" | "temp_c">> = {
  thriving: { soil_percent: 55, humidity_rh: 66, temp_c: 27 },
  okay: { soil_percent: 26, humidity_rh: 62, temp_c: 28 },
  thirsty: { soil_percent: 20, humidity_rh: 58, temp_c: 29 },
  stressed: { soil_percent: 8, humidity_rh: 40, temp_c: 36 },
};

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function soilScore(pct: number): number {
  if (pct < 18) return pct * 2.2;
  if (pct < 30) return 40 + (pct - 18) * 2;
  if (pct <= 70) return 100;
  if (pct <= 88) return 100 - (pct - 70) * 2.5;
  return clamp(55 - (pct - 88) * 4, 0, 55);
}

function humidityScore(rh: number): number {
  if (rh < 30) return rh * 1.6;
  if (rh < 45) return 48 + (rh - 30) * 2;
  if (rh <= 85) return 100;
  if (rh <= 95) return 100 - (rh - 85) * 4;
  return 60;
}

function tempScore(c: number): number {
  if (c < 10) return c * 4;
  if (c < 16) return 40 + (c - 10) * 6;
  if (c <= 32) return 100;
  if (c <= 38) return 100 - (c - 32) * 12;
  return clamp(28 - (c - 38) * 8, 0, 28);
}

/**
 * Health follows the worst reading, so dry soil alone is enough to make the
 * plant thirsty even when air and temperature are perfect.
 */
export function getPlantHealth(r: PlantReadings): PlantHealth {
  // Only score the readings we actually have.
  const scores: number[] = [];
  if (r.soil_percent != null) scores.push(soilScore(r.soil_percent));
  if (r.humidity_rh != null) scores.push(humidityScore(r.humidity_rh));
  if (r.temp_c != null) scores.push(tempScore(r.temp_c));
  if (r.leaf_health != null) scores.push(clamp(r.leaf_health, 0, 100));
  const score = scores.length ? Math.round(Math.min(...scores)) : 60;

  const tier: HealthTier =
    score >= 78 ? "thriving" : score >= 52 ? "okay" : score >= 32 ? "thirsty" : "stressed";

  return { tier, score, label: TIER_LABEL[tier], ...MESSAGES[tier] };
}
