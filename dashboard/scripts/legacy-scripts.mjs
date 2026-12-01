// Rewrites the camera page scripts in dist/ so old phone browsers can run them
// (lowest target: Chrome 54 on Android 6). Runs after `vite build`.
// Fails the build if any syntax newer than ES2016 survives.
import { transform } from "esbuild";
import { parse } from "acorn";
import { readFile, writeFile } from "node:fs/promises";

// Chrome 54 is the oldest real phone seen (Android 6). Its output is plain ES2016 with
// async lowered to generators, which Safari 10+ also runs. (Adding safari targets makes
// esbuild refuse, because it cannot lower a Safari-specific destructuring edge case.)
const TARGETS = ["chrome54"];
const FILES = [
  { file: "dist/phone/compat.js", ecmaVersion: 5 }, // must stay plain ES5
  { file: "dist/phone/frame.js", ecmaVersion: 2016 },
  { file: "dist/diag.js", ecmaVersion: 2016 },
  { file: "dist/phone/phone.js", ecmaVersion: 2016 },
];

for (const { file, ecmaVersion } of FILES) {
  const source = await readFile(file, "utf8");
  // compat.js is hand-written ES5: check it, don't rewrite it (esbuild would add arrows).
  const code =
    ecmaVersion === 5 ? source : (await transform(source, { loader: "js", target: TARGETS, format: "iife" })).code;
  try {
    parse(code, { ecmaVersion, sourceType: "script" });
  } catch (err) {
    console.error(`legacy FAILED  ${file}: ${err.message}`);
    process.exit(1);
  }
  await writeFile(file, code);
  console.log(`legacy ok  ${file}  (ES${ecmaVersion === 5 ? 5 : ecmaVersion}, ${code.length} bytes)`);
}
