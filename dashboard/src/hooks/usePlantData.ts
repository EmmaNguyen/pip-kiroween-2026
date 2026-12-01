import { useEffect, useRef, useState } from "react";
import { useEsp32Simulator } from "./useEsp32Simulator";
import type { PlantReadings } from "../types";
import type { BatteryInfo } from "../battery";

const TOKEN_KEY = "plant.readToken";
const POLL_MS = 30_000;
// The camera sends one update an hour; allow a late or skipped one before calling it stale.
const STALE_MS = 75 * 60_000;
const CAMERA_FRESH_MS = 75 * 60_000;
const TOAST_MS = 6_000;

export type DataSource = "simulated" | "live" | "stale";
export type CameraState = "connected" | "offline" | "none";

interface Stamped {
  t: number;
  [key: string]: number;
}
export interface PlantInfo {
  name: string;
  /** Planting date, YYYY-MM-DD. */
  planted: string;
}
interface LatestResponse {
  phone: Stamped | null;
  sensor: Stamped | null;
  plant?: PlantInfo | null;
  photo?: { t: number; bytes: number } | null;
  now: number;
}
interface Live {
  reading: PlantReadings;
  ageMin: number;
  stale: boolean;
  camera: CameraState;
  cameraAgeMin: number;
  plant: PlantInfo | null;
  battery: BatteryInfo | null;
  photoT: number | null;
}

function merge(body: LatestResponse): Live | null {
  const { phone, sensor, now } = body;
  const plant = body.plant ?? null;
  // Only the camera app sends green_pct, so a record without it is not a camera.
  const cameraRecord = phone && "green_pct" in phone ? phone : null;
  const cameraAgeMs = cameraRecord ? now - cameraRecord.t : Infinity;
  const camera: CameraState = !cameraRecord ? "none" : cameraAgeMs <= CAMERA_FRESH_MS ? "connected" : "offline";
  const cameraAgeMin = cameraRecord ? Math.max(0, Math.round(cameraAgeMs / 60_000)) : 0;

  if (!phone && !sensor && !plant && !body.photo) return null;
  const updated = Math.max(phone?.t ?? 0, sensor?.t ?? 0);
  const ageMs = now - updated;
  return {
    // A real sensor wins over the phone's weather lookup.
    reading: {
      mock: false,
      soil_percent: sensor?.soil_percent ?? null,
      humidity_rh: sensor?.humidity_rh ?? phone?.humidity_rh ?? null,
      temp_c: sensor?.temp_c ?? phone?.temp_c ?? null,
      soil_mv: null,
      leaf_health: phone?.leaf_health ?? null,
    },
    ageMin: Math.max(0, Math.round(ageMs / 60_000)),
    stale: ageMs > STALE_MS,
    camera,
    cameraAgeMin,
    plant,
    battery:
      cameraRecord && typeof cameraRecord.battery === "number"
        ? {
            level: cameraRecord.battery,
            charging: cameraRecord.charging === 1 ? true : cameraRecord.charging === 0 ? false : null,
            t: cameraRecord.t,
            prev_level: typeof cameraRecord.battery_prev === "number" ? cameraRecord.battery_prev : null,
            prev_t: typeof cameraRecord.battery_prev_t === "number" ? cameraRecord.battery_prev_t : null,
          }
        : null,
    photoT: body.photo?.t ?? null,
  };
}

/** Live data from the relay when a read token is saved, otherwise the simulator. */
export function usePlantData() {
  const sim = useEsp32Simulator();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) ?? "");
  const [live, setLive] = useState<Live | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraJustConnected, setCameraJustConnected] = useState(false);
  const lastCamera = useRef<CameraState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [photo, setPhoto] = useState<{ t: number; url: string } | null>(null);
  const photoT = token ? (live?.photoT ?? null) : null;

  // Download the latest photo (read token) whenever a newer one exists.
  useEffect(() => {
    if (!token || photoT == null) return;
    const controller = new AbortController();
    let url: string | null = null;
    (async () => {
      try {
        const res = await fetch("/api/photo", { headers: { authorization: `Bearer ${token}` }, signal: controller.signal });
        if (!res.ok) return;
        url = URL.createObjectURL(await res.blob());
        setPhoto({ t: photoT, url });
      } catch {
        // The photo is optional; readings still show without it.
      }
    })();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [token, photoT]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    lastCamera.current = null;

    const pull = async () => {
      try {
        const res = await fetch("/api/latest", {
          headers: { authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (res.status === 401) {
          setError("Wrong read token");
          return;
        }
        if (!res.ok) {
          setError(`Relay error ${res.status}`);
          return;
        }
        const next = merge((await res.json()) as LatestResponse);
        const camera = next?.camera ?? "none";
        // Celebrate only a change to connected, not a camera that was already on.
        if (camera === "connected" && lastCamera.current !== null && lastCamera.current !== "connected") {
          setCameraJustConnected(true);
          if (toastTimer.current) clearTimeout(toastTimer.current);
          toastTimer.current = setTimeout(() => setCameraJustConnected(false), TOAST_MS);
        }
        lastCamera.current = camera;
        setLive(next);
        setError(null);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Offline");
      }
    };

    void pull();
    const id = setInterval(pull, POLL_MS);
    return () => {
      controller.abort();
      clearInterval(id);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [token]);

  const connect = (value: string) => {
    const clean = value.trim();
    if (clean) localStorage.setItem(TOKEN_KEY, clean);
    else localStorage.removeItem(TOKEN_KEY);
    setLive(null);
    setError(null);
    setCameraJustConnected(false);
    setToken(clean);
  };

  const usingLive = Boolean(token) && live !== null;
  const source: DataSource = !usingLive ? "simulated" : live.stale ? "stale" : "live";

  return {
    reading: usingLive ? live.reading : sim.reading,
    source,
    ageMin: usingLive ? live.ageMin : 0,
    camera: token ? (live?.camera ?? "none") : null,
    cameraAgeMin: live?.cameraAgeMin ?? 0,
    cameraJustConnected,
    plant: usingLive ? live.plant : null,
    battery: usingLive ? live.battery : null,
    photoUrl: photo && photo.t === photoT ? photo.url : null,
    photoT,
    error,
    hasToken: Boolean(token),
    connect,
    fakeIp: sim.fakeIp,
    pollMs: sim.pollMs,
    pollCount: sim.pollCount,
  };
}
