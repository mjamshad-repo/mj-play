/**
 * Fails the build when the JavaScript payload grows past the agreed budget.
 *
 * Measured against the static export, which is what the Android app ships and
 * what a first-time visitor downloads. Sizes are gzipped, because that is what
 * actually crosses the network.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const OUT = "out/_next/static/chunks";
const budget = JSON.parse(await readFile("performance-budget.json", "utf8"));

async function walk(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await walk(path)));
    else if (entry.name.endsWith(".js")) found.push(path);
  }
  return found;
}

try {
  await stat(OUT);
} catch {
  console.error(`${OUT} not found. Run: npm run build:static`);
  process.exit(1);
}

const files = await walk(OUT);
const sized = [];
for (const file of files) {
  const gz = gzipSync(await readFile(file)).length / 1024;
  sized.push({ file, kb: gz });
}
sized.sort((a, b) => b.kb - a.kb);

const total = sized.reduce((sum, f) => sum + f.kb, 0);
const headroom = (100 * (1 - total / budget.totalJsKb)).toFixed(0);
const largest = sized[0];

const failures = [];
if (total > budget.totalJsKb) {
  failures.push(`total JS ${total.toFixed(1)}kb exceeds ${budget.totalJsKb}kb`);
}
if (largest && largest.kb > budget.largestSingleChunkKb) {
  failures.push(
    `largest chunk ${largest.file} is ${largest.kb.toFixed(1)}kb, over ${budget.largestSingleChunkKb}kb`,
  );
}

console.log(
  `Gzipped JS in ${OUT}: ${total.toFixed(1)}kb of ${budget.totalJsKb}kb across ${sized.length} files (${headroom}% headroom)`,
);
for (const { file, kb } of sized.slice(0, 8)) {
  console.log(`  ${kb.toFixed(1).padStart(7)}kb  ${file}`);
}

if (failures.length > 0) {
  console.error("\nPerformance budget exceeded:");
  for (const failure of failures) console.error(`  - ${failure}`);
  console.error(
    "\nEither reduce the payload or raise the number in performance-budget.json with a reason.",
  );
  process.exit(1);
}
console.log("\nWithin budget.");
