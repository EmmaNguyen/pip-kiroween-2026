/** Camera phone battery, as reported with each hourly update. */
export type BatteryInfo = {
  level: number; // 0-100
  charging: boolean | null; // null when the phone's browser can't tell
  t: number; // when it was reported
  prev_level: number | null; // an earlier reading (at least 30 min before), for the drain rate
  prev_t: number | null;
};

export type BatteryLevel = "good" | "mid" | "low";

/** Percent lost per hour since the earlier reading, or null if there isn't one. */
export function dropPerHour(b: BatteryInfo): number | null {
  if (b.prev_level == null || b.prev_t == null) return null;
  const hours = (b.t - b.prev_t) / 3_600_000;
  if (hours < 0.5) return null;
  return (b.prev_level - b.level) / hours;
}

const FAST_DROP_PER_HOUR = 15;

export function batteryLevel(b: BatteryInfo): BatteryLevel {
  if (b.level < 20) return "low";
  const fast = b.charging !== true && (dropPerHour(b) ?? 0) >= FAST_DROP_PER_HOUR;
  if (b.level < 50 || fast) return "mid";
  return "good";
}

/** Show "Plug me in!" when not charging and low or dropping fast. */
export function needsCharging(b: BatteryInfo): boolean {
  if (b.charging === true) return false;
  return b.level < 20 || (dropPerHour(b) ?? 0) >= FAST_DROP_PER_HOUR;
}

/** "−28 % in the last hour" / "−57 % in 2 h", or null when not dropping. */
export function dropText(b: BatteryInfo): string | null {
  if (b.prev_level == null || b.prev_t == null) return null;
  const lost = Math.round(b.prev_level - b.level);
  const hours = (b.t - b.prev_t) / 3_600_000;
  if (lost < 1 || hours < 0.5) return null;
  return `−${lost} % in ${hours < 1.5 ? "the last hour" : `${Math.round(hours)} h`}`;
}
