import { useState } from "react";
import { usePlantData } from "./hooks/usePlantData";
import { PlantSprite } from "./components/PlantSprite";
import { GrowthSprite } from "./components/GrowthSprite";
import { Heart } from "./components/Heart";
import { BatteryIcon } from "./components/Battery";
import { needsCharging } from "./battery";
import { STAGES, getGrowth } from "./growth";
import { NEEDS, range, stageHealth, verdictWord, type Verdict } from "./conditions";
import {
  TIER_LABEL,
  TIER_ORDER,
  TIER_PRESETS,
  getPlantHealth,
  type HealthTier,
} from "./plantHealth";
import type { PlantReadings } from "./types";
import "./App.css";

const DEFAULT_NAME = "Basil";
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const LEAVES_FROM_INDEX = STAGES.findIndex((s) => s.key === "seedling");
const HEARTS = 5;
const SOIL_SEGMENTS = 10;

function ConditionRow(props: {
  label: string;
  value: string;
  ideal: string;
  verdict: Verdict | null;
  kind: "temp" | "humidity";
}) {
  const { label, value, ideal, verdict, kind } = props;
  const level = verdict === null ? "none" : verdict === "ideal" ? "ideal" : verdict.startsWith("too") ? "bad" : "off";
  return (
    <div className="best-row">
      <span className="best-label">{label}</span>
      <strong className="best-value">{value}</strong>
      <span className={`best-verdict best-${level}`}>
        {verdict === null ? "no reading" : verdict === "ideal" ? "✓ ideal" : verdictWord(kind, verdict)}
      </span>
      <span className="best-range">best {ideal}</span>
    </div>
  );
}

export default function App() {
  const data = usePlantData();
  const [override, setOverride] = useState<HealthTier | null>(null);
  const [tokenInput, setTokenInput] = useState("");

  const name = data.plant?.name ?? DEFAULT_NAME;
  const growth = getGrowth(data.plant?.planted);
  // Before real leaves appear, the camera mostly sees brown pebbles, so leaf colour
  // would wrongly say "needs care". It only counts from the seedling stage.
  const leavesCount = !growth || growth.index >= LEAVES_FROM_INDEX;
  const reading: PlantReadings = override
    ? { ...data.reading, ...TIER_PRESETS[override], leaf_health: null }
    : leavesCount
      ? data.reading
      : { ...data.reading, leaf_health: null };
  // With a planting date, health is judged against what this growth stage needs.
  // The simulate buttons keep the generic scoring so every mood can be previewed.
  const needs = growth ? NEEDS[growth.stage.key] : null;
  const staged = growth && !override ? stageHealth(growth.stage, reading.temp_c, reading.humidity_rh, reading.leaf_health) : null;
  const health = staged ?? getPlantHealth(reading);
  // Health warnings win over the growth story.
  const urgent = health.tier === "thirsty" || health.tier === "stressed";
  const message = staged && growth
    ? staged.tier === "thriving"
      ? `${growth.stage.message} ${staged.message}`
      : staged.message
    : growth && !urgent
      ? growth.stage.message
      : health.message;

  const round = (n: number | null | undefined) => (n == null ? null : Math.round(n));
  const soil = round(reading.soil_percent);
  const humidity = round(reading.humidity_rh);
  const temp = round(reading.temp_c);
  const leaf = round(reading.leaf_health);
  const hearts = Math.max(0, Math.min(HEARTS, Math.ceil(health.score / (100 / HEARTS))));
  // Bar shows soil moisture, or leaf greenness when there is no soil sensor.
  const barFilled = Math.round(((soil ?? leaf ?? 0) / 100) * SOIL_SEGMENTS);

  const sourceNote = override
    ? "simulated mood"
    : data.source === "live"
      ? `live · updated ${data.ageMin} min ago`
      : data.source === "stale"
        ? `offline · last update ${data.ageMin} min ago`
        : "mock sensors";

  return (
    <div className={`world tier-${health.tier}`}>
      <div className="clouds" aria-hidden="true">
        <span className="cloud c1" />
        <span className="cloud c2" />
        <span className="cloud c3" />
      </div>

      <main className="screen">
        <p className="sr" role="status">
          {name} is {health.label.toLowerCase()}.
          {growth && ` Growth stage: ${growth.stage.label}, day ${growth.day} since planting.`}
          {soil != null && ` Soil ${soil} percent.`}
          {humidity != null && ` Air humidity ${humidity} percent.`}
          {temp != null && ` Temperature ${temp} degrees.`}
          {leaf != null && ` Leaves ${leaf} percent green.`} {health.tip}
        </p>

        <header className="plate" aria-hidden="true">
          <div className="plate-top">
            <span className="plate-name">{name}</span>
            {growth ? (
              <span className="mood mood-stage">
                {growth.stage.label} · day {growth.day}
              </span>
            ) : (
              <span className={`mood mood-${health.tier}`}>{health.label}</span>
            )}
          </div>
          <div className="hearts">
            {Array.from({ length: HEARTS }, (_, i) => (
              <Heart key={i} filled={i < hearts} />
            ))}
          </div>
        </header>

        {data.camera && !override && (
          <div className="chips">
            <p className={`cam cam-${data.camera}`}>
              <span className="cam-dot" aria-hidden="true" />
              {data.camera === "connected"
                ? "Camera connected"
                : data.camera === "offline"
                  ? `Camera offline · last seen ${data.cameraAgeMin} min ago`
                  : "No camera yet"}
            </p>
            {data.battery && (
              <p className={`cam battery-chip${data.camera === "connected" && needsCharging(data.battery) ? " battery-chip-warn" : ""}`}>
                <BatteryIcon info={data.battery} />
                {data.camera === "connected" && needsCharging(data.battery) && <span>Plug me in!</span>}
              </p>
            )}
          </div>
        )}
        {data.cameraJustConnected && (
          <div className="toast" role="status">
            ✓ Camera connected! {name} is being watched.
          </div>
        )}

        <section className="stage" aria-hidden="true">
          <div className="hill" />
          <div className="shadow" />
          <div className="sprite-wrap">
            {growth ? <GrowthSprite stage={growth.stage.key} tier={health.tier} /> : <PlantSprite tier={health.tier} />}
          </div>
          {health.tier === "thirsty" && <div className="bubble">{staged ? "too dry!" : "water pls?"}</div>}
          {health.tier === "stressed" && <div className="bubble bubble-alert">help!</div>}
          {health.tier === "thriving" && <div className="bubble bubble-happy">yay!</div>}
        </section>

        <section className="meadow">
          {growth && (
            <div className="panel growth" aria-hidden="true">
              <div className="hp-head">
                <span className="hp-label">Growth</span>
                <span className="growth-day">day {growth.day}</span>
              </div>
              <ol className="growth-steps">
                {STAGES.map((s, i) => (
                  <li key={s.key} className={i < growth.index ? "done" : i === growth.index ? "now" : "later"}>
                    <span className="growth-dot">{i < growth.index ? "✓" : ""}</span>
                    <span className="growth-label">{s.label}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {data.photoUrl && data.photoT != null && !override && (
            <div className="panel photo-card">
              <div className="hp-head">
                <span className="hp-label">Latest photo</span>
                <span className="growth-day">{clock(data.photoT)}</span>
              </div>
              <img className="photo-img" src={data.photoUrl} alt={`Latest photo of ${name}, taken ${clock(data.photoT)}`} />
              <p className="best-water">Deleted after 24 hours. It shows whatever the camera sees.</p>
            </div>
          )}
          {growth && needs ? (
            // LECA + water: no soil panel. Show what this stage needs next to the readings.
            <div className="panel best" aria-hidden="true">
              <div className="hp-head">
                <span className="hp-label">Best for {growth.stage.label}</span>
                <span className="best-medium">LECA + water</span>
              </div>
              <ConditionRow
                label="Warmth"
                value={temp == null ? "—" : `${temp} °C`}
                ideal={range(needs.temp.ideal, " °C")}
                verdict={staged?.temp ?? null}
                kind="temp"
              />
              <ConditionRow
                label="Air"
                value={humidity == null ? "—" : `${humidity} %`}
                ideal={range(needs.humidity.ideal, " %")}
                verdict={staged?.humidity ?? null}
                kind="humidity"
              />
              <p className="best-water">💧 {needs.water}</p>
            </div>
          ) : (
            <div className="panel hp" aria-hidden="true">
              <div className="hp-head">
                <span className="hp-label">{soil == null && leaf != null ? "Leaves" : "Soil"}</span>
                <span className="hp-value">
                  {soil == null && leaf != null ? `${leaf}%` : soil == null ? "—" : `${soil}%`}
                </span>
              </div>
              <div className="hp-bar">
                {Array.from({ length: SOIL_SEGMENTS }, (_, i) => (
                  <span key={i} className={i < barFilled ? "seg on" : "seg"} />
                ))}
              </div>
            </div>
          )}

          <div className="stats" aria-hidden="true">
            <div className="panel stat stat-air">
              <svg viewBox="0 0 24 28" className="icon">
                <path
                  d="M12 2 C12 2 4 12 4 18 A8 8 0 0 0 20 18 C20 12 12 2 12 2Z"
                  fill="#8fd3ff"
                  stroke="#5a3a2e"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path d="M8.5 17 A4 4 0 0 0 12 21" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <div>
                <strong>{humidity == null ? "—" : `${humidity}%`}</strong>
                <small>Air</small>
              </div>
            </div>
            <div className="panel stat stat-temp">
              <svg viewBox="0 0 28 28" className="icon">
                <g stroke="#5a3a2e" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M14 2 V5 M14 23 V26 M2 14 H5 M23 14 H26 M5.5 5.5 L7.6 7.6 M20.4 20.4 L22.5 22.5 M5.5 22.5 L7.6 20.4 M20.4 7.6 L22.5 5.5" />
                </g>
                <circle cx="14" cy="14" r="6.5" fill={temp != null && temp > 34 ? "#ff9a5c" : temp != null && temp < 14 ? "#b5d6f2" : "#ffd54a"} stroke="#5a3a2e" strokeWidth="2.2" />
              </svg>
              <div>
                <strong>{temp == null ? "—" : `${temp}°C`}</strong>
                <small>Warmth</small>
              </div>
            </div>
          </div>

          <div className="dialog" aria-hidden="true">
            <span className="dialog-name">{name}</span>
            <p className="dialog-text">{message}</p>
            {growth && !urgent && <p className="dialog-tip">{growth.stage.next}</p>}
            <p className="dialog-tip">{health.tip}</p>
            {staged && growth && staged.humidity?.includes("low") && growth.index <= 1 && (
              <p className="dialog-tip">Keeping the lid on raises the humidity around the seeds.</p>
            )}
            <span className="dialog-next">▼</span>
          </div>

          <div className="simulate" role="group" aria-label="Simulate plant mood">
            <button type="button" aria-pressed={override === null} onClick={() => setOverride(null)}>
              Auto
            </button>
            {TIER_ORDER.map((t) => (
              <button key={t} type="button" aria-pressed={override === t} onClick={() => setOverride(t)}>
                {TIER_LABEL[t]}
              </button>
            ))}
          </div>

          <p className="footnote">
            <a href="/">← Welcome page</a> · {sourceNote}
          </p>
          <p className="footnote">Sends anonymous diagnostics (device, browser, errors). Add #nodiag to turn off.</p>
          {data.error && <p className="footnote footnote-error" role="alert">{data.error}</p>}

          <form
            className="connect"
            onSubmit={(e) => {
              e.preventDefault();
              data.connect(tokenInput);
              setTokenInput("");
            }}
          >
            <input
              type="password"
              autoComplete="off"
              placeholder={data.hasToken ? "Read token saved" : "Read token for live data"}
              aria-label="Read token"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
            />
            <button type="submit">{tokenInput ? "Connect" : data.hasToken ? "Disconnect" : "Connect"}</button>
          </form>
        </section>
      </main>
    </div>
  );
}
