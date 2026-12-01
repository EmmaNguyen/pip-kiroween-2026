// Shows recent page diagnostics, grouped by visit.
// Usage: npm run diag            (last 60 minutes)
//        npm run diag -- 1440    (last 24 hours)
//        npm run diag -- 60 --local
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const local = args.includes("--local");
const minutes = Number(args.find((a) => !a.startsWith("--")) ?? 60);
if (!Number.isFinite(minutes) || minutes <= 0) {
  console.error("usage: npm run diag -- [minutes] [--local]");
  process.exit(1);
}

const since = Math.floor(Date.now() - minutes * 60_000); // a number, safe to inline
const sql =
  "SELECT ts, session, page, event, detail, device, ms FROM diag_events " +
  `WHERE ts >= ${since} ORDER BY ts, id LIMIT 2000`;

const out = execFileSync(
  "npx",
  ["wrangler", "d1", "execute", "plant-diag", local ? "--local" : "--remote", "--json", "--command", sql],
  { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }
);
const rows = JSON.parse(out)[0]?.results ?? [];
if (rows.length === 0) {
  console.log(`No diagnostics in the last ${minutes} min.`);
  process.exit(0);
}

const sessions = new Map();
for (const r of rows) {
  if (!sessions.has(r.session)) sessions.set(r.session, { page: r.page, first: r.ts, device: null, events: [] });
  const s = sessions.get(r.session);
  if (r.device && !s.device) s.device = JSON.parse(r.device);
  s.events.push(r);
}

const time = (ts) => new Date(ts).toLocaleString();
for (const [id, s] of sessions) {
  const d = s.device ?? {};
  const deviceLine = s.device
    ? [
        `${d.os} ${d.osv}`.trim(),
        `${d.browser} ${d.bv}`.trim(),
        d.mobile ? "mobile" : "desktop",
        d.inApp ? `IN-APP BROWSER: ${d.inApp}` : null,
        d.screen ? `screen ${d.screen}` : null,
        d.secure === false ? "NOT SECURE" : null,
        d.cameraApi === false ? "NO CAMERA API" : null,
        d.wakeLock === false ? "no wake lock" : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "(device info not received)";
  console.log(`\n■ ${s.page} · ${time(s.first)} · visit ${id.slice(0, 8)}`);
  console.log(`  ${deviceLine}`);
  for (const e of s.events) {
    const at = e.ms == null ? "      " : `${(e.ms / 1000).toFixed(1).padStart(5)}s`;
    const flag = /error|failed|rejection|ended|slow/.test(e.event) ? "!" : " ";
    console.log(`  ${flag}${at}  ${e.event.padEnd(18)} ${e.detail ?? ""}`);
  }
}
console.log(`\n${sessions.size} visit(s), ${rows.length} event(s) in the last ${minutes} min.`);
