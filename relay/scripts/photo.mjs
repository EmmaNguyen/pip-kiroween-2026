// Downloads the one manual photo sent from the camera page.
// Usage: npm run photo   -> saves relay/.photos/latest.jpg
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const KV_ID = "69fb8c9339cc48e29ecefca8a49f0b50"; // PLANT_KV, see wrangler.toml
const get = (key) =>
  execFileSync("npx", ["wrangler", "kv", "key", "get", key, "--namespace-id", KV_ID, "--remote"], {
    stdio: ["ignore", "pipe", "ignore"],
    maxBuffer: 2 * 1024 * 1024,
  });

let meta;
try {
  meta = JSON.parse(get("photo:meta").toString("utf8"));
} catch {
  console.log("No photo stored (none sent yet, or it was deleted after 24 hours).");
  process.exit(0);
}
const photo = get("photo:latest");
if (photo[0] !== 0xff || photo[1] !== 0xd8) {
  console.log("Stored value is not a JPEG. Nothing saved.");
  process.exit(1);
}
mkdirSync(".photos", { recursive: true });
writeFileSync(".photos/latest.jpg", photo);
const ageMin = Math.round((Date.now() - meta.t) / 60000);
console.log(`Saved .photos/latest.jpg (${Math.round(photo.length / 1024)} KB), sent ${new Date(meta.t).toLocaleString()} (${ageMin} min ago).`);
