import { useEffect, useState } from "react";
import { simulateEsp32, formatUptime } from "../simulator";
import type { HistoryPoint, PlantReadings } from "../types";

const POLL_MS = 5000;
const MAX_HISTORY = 48;

export function useEsp32Simulator() {
  const [reading, setReading] = useState<PlantReadings>(() => simulateEsp32());
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [started] = useState(() => Date.now());
  const [tick, setTick] = useState(0);
  const [uptime, setUptime] = useState(() => formatUptime(0));

  useEffect(() => {
    const poll = () => {
      const now = Date.now();
      setUptime(formatUptime(now - started));
      const next = simulateEsp32(now);
      setReading(next);
      setHistory((prev) => {
        const point: HistoryPoint = { ...next, t: now };
        const merged = [...prev, point];
        return merged.length > MAX_HISTORY ? merged.slice(-MAX_HISTORY) : merged;
      });
      setTick((n) => n + 1);
    };
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => clearInterval(id);
  }, [started]);

  return {
    reading,
    history,
    pollCount: tick,
    uptime,
    fakeIp: "192.168.1.42",
    pollMs: POLL_MS,
  };
}
