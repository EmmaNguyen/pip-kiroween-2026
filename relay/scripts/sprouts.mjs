// Shows the AI's sprout counts for recent photos.
// Usage: npm run sprouts            (last 6 photos)
//        npm run sprouts -- 24      (last 24)
//        npm run sprouts -- 6 --local
import { execFileSync } from "node:child_process";

const KV_ID = "69fb8c9339cc48e29ecefca8a49f0b50"; // PLANT_KV, see wrangler.toml
const args = process.argv.slice(2);
const local = args.includes("--local");
const n = Number(args.find((a) => !a.startsWith("--")) ?? 6);

const cmd = ["wrangler", "kv", "key", "get", "sprouts:log"];
cmd.push(...(local ? ["--binding", "PLANT_KV", "--local"] : ["--namespace-id", KV_ID, "--remote"]));

let log;
try {
  log = JSON.parse(execFileSync("npx", cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
} catch {
  console.log("No sprout counts yet. They start with the next photo.");
  process.exit(0);
}

const label = { seed: "seed", root: "root showing", seed_leaves: "two seed leaves", true_leaves: "real leaves", unknown: "unclear" };
for (const e of log.slice(0, n)) {
  const when = new Date(e.t).toLocaleString();
  if (e.status !== "ok") {
    console.log(`\n■ ${when} · ${e.status}${e.error ? `: ${e.error}` : ""}`);
    continue;
  }
  const stages = Object.entries(e.by_stage)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${v} ${label[k] ?? k}`)
    .join(", ");
  console.log(`\n■ ${when} · ${e.count} sprout(s) · confidence ${e.confidence}`);
  if (e.reported_count != null && e.reported_count !== e.count) console.log(`  (model said ${e.reported_count}, listed ${e.count})`);
  if (stages) console.log(`  ${stages}`);
  e.sprouts.forEach((s, i) => console.log(`   ${String(i + 1).padStart(2)}. ${(label[s.stage] ?? s.stage).padEnd(16)} ${s.where}`));
  if (e.notes) console.log(`  note: ${e.notes}`);
}
