export type GrowthStage = "seed" | "sprouting" | "sprout" | "seedling" | "grown";

export type StageInfo = {
  key: GrowthStage;
  label: string;
  /** First day (days since planting) of this stage. Tuned for cabbage and similar fast seeds at ~25 °C. */
  fromDay: number;
  message: string;
  next: string;
};

export const STAGES: StageInfo[] = [
  { key: "seed", label: "Seed", fromDay: 0, message: "Zzz… I'm a seed, soaking up water.", next: "Next: my seed coat cracks open." },
  { key: "sprouting", label: "Sprouting", fromDay: 2, message: "Something is happening! My seed is cracking open.", next: "Next: two round seed leaves." },
  { key: "sprout", label: "Sprout", fromDay: 5, message: "I'm a sprout! My two seed leaves are open.", next: "Next: my first real leaves." },
  { key: "seedling", label: "Seedling", fromDay: 13, message: "Look, real leaves! I'm a seedling now.", next: "Next: growing big and leafy." },
  { key: "grown", label: "Grown", fromDay: 36, message: "I'm all grown up and leafy!", next: "Keep the light and water steady." },
];

/** Whole days from the planting date to today, in the viewer's local time. Planting day is day 0. */
export function daysSince(planted: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(planted);
  if (!m) return null;
  const start = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((today.getTime() - start.getTime()) / 86_400_000));
}

export function getGrowth(planted: string | null | undefined, now = new Date()) {
  if (!planted) return null;
  const day = daysSince(planted, now);
  if (day === null) return null;
  let index = 0;
  STAGES.forEach((s, i) => {
    if (day >= s.fromDay) index = i;
  });
  return { day, index, stage: STAGES[index] };
}
