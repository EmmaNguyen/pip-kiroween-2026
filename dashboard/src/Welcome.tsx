import { useEffect, useState } from "react";
import { GrowthSprite } from "./components/GrowthSprite";
import { Heart } from "./components/Heart";
import { BatteryIcon, PhoneIcon } from "./components/Battery";
import { batteryLevel, dropText, needsCharging, type BatteryInfo } from "./battery";
import { getGrowth, type GrowthStage } from "./growth";
import { NEEDS, range, stageHealth, verdictWord, type Verdict } from "./conditions";
import "./App.css";

/** Shape of the public GET /api/summary. */
type Summary = {
  plant: { name: string; planted: string } | null;
  reading: { temp_c: number | null; humidity_rh: number | null; t: number } | null;
  leaf_health: number | null;
  camera_t: number | null;
  camera_battery?: BatteryInfo | null;
  now: number;
};

// A friendly label for the drawn plant at each stage.
const STAGE_TAG: Record<GrowthStage, string> = {
  seed: "sleeping…",
  sprouting: "cracking open!",
  sprout: "two leaves!",
  seedling: "real leaves!",
  grown: "all grown!",
};

const POLL_MS = 60_000;
// The camera sends one update an hour; allow a late one before calling it offline.
const FRESH_MS = 75 * 60_000;
const HEARTS = 5;

function useSummary() {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const pull = async () => {
      try {
        const res = await fetch("/api/summary", { signal: controller.signal });
        if (!res.ok) {
          setError(res.status === 429 ? "Busy right now, trying again soon." : `Relay error ${res.status}`);
          return;
        }
        setData((await res.json()) as Summary);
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
    };
  }, []);

  return { data, error };
}

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function Reading(props: { value: string; verdict: Verdict | null; kind: "temp" | "humidity"; best: string }) {
  const { value, verdict, kind, best } = props;
  const level = verdict === null ? "none" : verdict === "ideal" ? "ideal" : verdict.startsWith("too") ? "bad" : "off";
  return (
    <div className="live-reading">
      <strong>{value}</strong>
      <span className={`best-verdict best-${level}`}>
        {verdict === null ? "no reading" : verdict === "ideal" ? "✓ ideal" : verdictWord(kind, verdict)}
      </span>
      <small>best {best}</small>
    </div>
  );
}

export default function Welcome() {
  const { data, error } = useSummary();

  const growth = getGrowth(data?.plant?.planted);
  const needs = growth ? NEEDS[growth.stage.key] : null;
  const temp = data?.reading?.temp_c ?? null;
  const humidity = data?.reading?.humidity_rh ?? null;
  const staged = growth ? stageHealth(growth.stage, temp, humidity, data?.leaf_health ?? null) : null;
  const tier = staged?.tier ?? "okay";
  const hearts = staged ? Math.max(0, Math.min(HEARTS, Math.ceil(staged.score / (100 / HEARTS)))) : 0;

  const updated = data?.reading?.t ?? data?.camera_t ?? null;
  const cameraOn = data?.camera_t != null && data.now - data.camera_t <= FRESH_MS;
  const fresh = updated != null && data != null && data.now - updated <= FRESH_MS;
  // The speech bubble says what's off ("a bit warm!"), or "yay!" when everything is ideal.
  const bubble = !staged
    ? "hello!"
    : staged.tier === "thriving"
      ? "yay!"
      : staged.temp && staged.temp !== "ideal"
        ? `${verdictWord("temp", staged.temp)}!`
        : staged.humidity && staged.humidity !== "ideal"
          ? `${verdictWord("humidity", staged.humidity)}!`
          : staged.leaves && staged.leaves !== "ideal"
            ? "pale leaves!"
            : "hello!";

  const battery = data?.camera_battery ?? null;
  const batteryStale = battery != null && data != null && data.now - battery.t > FRESH_MS;
  const batteryWarn = battery != null && !batteryStale && needsCharging(battery);
  const batteryDrop = battery ? dropText(battery) : null;

  return (
    <div className={`world tier-${tier} welcome`}>
      <div className="clouds" aria-hidden="true">
        <span className="cloud c1" />
        <span className="cloud c2" />
        <span className="cloud c3" />
      </div>

      <main className="screen">
        <header className="welcome-hero">
          <h1>Plant Monitor</h1>
          <p>Watching tiny seeds grow, live</p>
        </header>

        <section className="stage welcome-stage" aria-hidden="true">
          <div className="hill" />
          <div className="shadow" />
          <div className="sprite-wrap">
            <GrowthSprite stage={growth?.stage.key ?? "seed"} tier={tier} />
          </div>
          <div className={`bubble ${tier === "thriving" ? "bubble-happy" : tier === "stressed" ? "bubble-alert" : ""}`}>{bubble}</div>
          {growth && <div className="stage-tag">{STAGE_TAG[growth.stage.key]}</div>}
        </section>

        <section className="meadow">
          <div className="panel live" role="status" aria-live="polite">
            <div className="live-head">
              <span className={`live-dot ${cameraOn ? "on" : "off"}`} aria-hidden="true" />
              <span className="hp-label">Live now</span>
              <span className="live-time">
                {!data ? "loading…" : updated == null ? "no readings yet" : `${fresh ? "updated" : "last update"} ${clock(updated)}`}
              </span>
            </div>

            {data && (
              <>
                <div className="live-title">
                  <span className="live-name">{data.plant?.name ?? "My plant"}</span>
                  {growth && (
                    <span className="mood mood-stage">
                      {growth.stage.label} · day {growth.day}
                    </span>
                  )}
                </div>
                {staged && (
                  <div className="hearts" aria-label={`${hearts} of ${HEARTS} hearts`}>
                    {Array.from({ length: HEARTS }, (_, i) => (
                      <Heart key={i} filled={i < hearts} />
                    ))}
                  </div>
                )}
                {needs && (
                  <div className="live-readings">
                    <Reading
                      value={temp == null ? "—" : `${Math.round(temp)} °C`}
                      verdict={staged?.temp ?? null}
                      kind="temp"
                      best={range(needs.temp.ideal, " °C")}
                    />
                    <Reading
                      value={humidity == null ? "—" : `${Math.round(humidity)} %`}
                      verdict={staged?.humidity ?? null}
                      kind="humidity"
                      best={range(needs.humidity.ideal, " %")}
                    />
                  </div>
                )}
                {!cameraOn && <p className="live-note">The camera is offline. These are the last readings it sent.</p>}
                {battery && (
                  <div className={`battery-row battery-${batteryLevel(battery)}${batteryWarn ? " battery-warn" : ""}`}>
                    <PhoneIcon />
                    <div className="battery-text">
                      <strong>
                        Camera phone
                        {!batteryStale && battery.charging === true && " · ⚡ charging"}
                        {!batteryStale && battery.charging === false && " · not charging"}
                      </strong>
                      <small>
                        {batteryStale
                          ? `Last seen ${clock(battery.t)} at ${Math.round(battery.level)} %. Probably asleep or off.`
                          : `reported ${clock(battery.t)}${batteryDrop && battery.charging !== true && !batteryWarn ? ` · ${batteryDrop}` : ""}`}
                      </small>
                      {batteryWarn && <span className="battery-alert">🔌 Plug me in!{batteryDrop ? ` ${batteryDrop}` : ""}</span>}
                    </div>
                    <BatteryIcon info={battery} />
                  </div>
                )}
              </>
            )}
            {error && <p className="live-note live-error">{error}</p>}

            <a className="live-button" href="/dashboard">
              Open the full dashboard ▶
            </a>
          </div>

          {growth && needs && (
            <div className="panel tip">
              <span className="hp-label">Today's tip</span>
              <p className="tip-main">{needs.care}</p>
              <p className="tip-next">{growth.stage.next}</p>
            </div>
          )}

          <p className="footnote">
            Camera phone? Open <a href="/c">/c</a> · Anonymous diagnostics, add #nodiag to turn off
          </p>
        </section>
      </main>
    </div>
  );
}
