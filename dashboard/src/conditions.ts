import type { GrowthStage, StageInfo } from "./growth";
import type { HealthTier, PlantHealth } from "./plantHealth";

/** [low, high] */
export type Range = [number, number];
export type Band = { ideal: Range; ok: Range };

export type Needs = {
  temp: Band; // °C
  humidity: Band; // % relative humidity
  water: string; // LECA + water guidance
  care: string;
};

// General guidance for cabbage and similar leafy seeds grown in LECA and water.
// Germination likes warm and humid; seedlings and plants prefer it cooler and airier.
export const NEEDS: Record<GrowthStage, Needs> = {
  seed: {
    temp: { ideal: [20, 30], ok: [10, 35] },
    humidity: { ideal: [70, 90], ok: [40, 95] }, // thermometer often sits outside the lid
    water: "Keep the water just under the top pebbles so the seeds stay damp.",
    care: "Keep the lid on until you see sprouts.",
  },
  sprouting: {
    temp: { ideal: [20, 30], ok: [10, 35] },
    humidity: { ideal: [70, 90], ok: [40, 95] }, // thermometer often sits outside the lid
    water: "Keep the water just under the top pebbles so the seeds stay damp.",
    care: "Keep the lid on until the seed leaves open.",
  },
  sprout: {
    temp: { ideal: [18, 25], ok: [12, 30] },
    humidity: { ideal: [60, 80], ok: [45, 90] },
    water: "Keep the water 1–2 cm below the top pebbles.",
    care: "Lift the lid each day for fresh air, and give bright light so it doesn't stretch.",
  },
  seedling: {
    temp: { ideal: [16, 22], ok: [10, 28] },
    humidity: { ideal: [50, 70], ok: [40, 85] },
    water: "Keep water in the bottom third of the cup and start quarter-strength hydroponic nutrients: plain water has none.",
    care: "Take the lid off and give 12+ hours of bright light.",
  },
  grown: {
    temp: { ideal: [15, 20], ok: [7, 27] },
    humidity: { ideal: [50, 70], ok: [40, 85] },
    water: "Keep water in the bottom third with nutrients, and change it every week.",
    care: "Steady bright light and water.",
  },
};

export type Verdict = "ideal" | "low" | "high" | "too low" | "too high";

export function judge(value: number | null | undefined, band: Band): Verdict | null {
  if (value == null) return null;
  if (value < band.ok[0]) return "too low";
  if (value > band.ok[1]) return "too high";
  if (value < band.ideal[0]) return "low";
  if (value > band.ideal[1]) return "high";
  return "ideal";
}

const WORDS = {
  temp: { low: "a bit cool", high: "a bit warm", "too low": "too cold", "too high": "too hot" },
  humidity: { low: "a bit dry", high: "a bit humid", "too low": "too dry", "too high": "too humid" },
} as const;

export const range = (r: Range, unit: string) => `${r[0]}–${r[1]}${unit}`;

export function verdictWord(kind: "temp" | "humidity", v: Verdict): string {
  return v === "ideal" ? "ideal" : WORDS[kind][v];
}

const SCORE: Record<Verdict, number> = { ideal: 100, low: 65, high: 65, "too low": 25, "too high": 25 };

export type StageHealth = PlantHealth & { temp: Verdict | null; humidity: Verdict | null; leaves: Verdict | null };

/**
 * Health judged against what the current growth stage needs.
 * Too dry air makes the plant "thirsty"; too hot, cold or humid makes it "stressed".
 */
export function stageHealth(
  stage: StageInfo,
  tempC: number | null | undefined,
  humidity: number | null | undefined,
  leafHealth: number | null | undefined
): StageHealth {
  const needs = NEEDS[stage.key];
  const t = judge(tempC, needs.temp);
  const h = judge(humidity, needs.humidity);
  // Leaf colour only means something once there are real leaves.
  const leavesCount = stage.key === "seedling" || stage.key === "grown";
  const l: Verdict | null =
    leavesCount && leafHealth != null ? (leafHealth >= 70 ? "ideal" : leafHealth >= 45 ? "low" : "too low") : null;

  const verdicts = [t, h, l].filter((v): v is Verdict => v !== null);
  const score = verdicts.length ? Math.min(...verdicts.map((v) => SCORE[v])) : 60;

  let tier: HealthTier;
  if (t === "too low" || t === "too high" || h === "too high" || l === "too low") tier = "stressed";
  else if (h === "too low") tier = "thirsty";
  else if (verdicts.some((v) => v !== "ideal")) tier = "okay";
  else tier = verdicts.length ? "thriving" : "okay";

  const name = { seed: "a seed", sprouting: "sprouting", sprout: "a sprout", seedling: "a seedling", grown: "a grown plant" }[stage.key];
  const issues: string[] = [];
  if (t && t !== "ideal") issues.push(`It's ${WORDS.temp[t]} for ${name}: ${Math.round(tempC as number)} °C, best ${range(needs.temp.ideal, " °C")}.`);
  if (h && h !== "ideal") issues.push(`The air is ${WORDS.humidity[h]}: ${Math.round(humidity as number)} %, best ${range(needs.humidity.ideal, " %")}.`);
  if (l && l !== "ideal") issues.push("My leaves look pale. Check light and nutrients.");

  const message = !verdicts.length
    ? "No warmth or air readings yet. Send a photo of the thermometer."
    : issues.length
      ? issues.join(" ")
      : `Warmth and air are just right for ${name}!`;

  const label = tier === "thriving" ? "Thriving" : tier === "okay" ? "Okay" : tier === "thirsty" ? "Too dry" : "Needs care";
  return { tier, score, label, message, tip: needs.care, temp: t, humidity: h, leaves: l };
}
