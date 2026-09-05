/**
 * Copies the score validator into the Deno edge-function tree.
 *
 * The two runtimes cannot share a module directly — Deno resolves relative URLs
 * with extensions and has no access to the Next path aliases — so the file is
 * copied verbatim with a header marking it generated. `--check` fails when the
 * copy has drifted, which is what CI runs.
 */
import { readFile, writeFile } from "node:fs/promises";

const SOURCE = "src/lib/scores/validate.ts";
const TARGET = "supabase/functions/_shared/validate.ts";
const HEADER = `// GENERATED FILE — do not edit.
// Copied from ${SOURCE} by scripts/sync-edge-shared.mjs.
// Run \`npm run sync:edge\` after changing the source.

`;

const expected = HEADER + (await readFile(SOURCE, "utf8"));

if (process.argv.includes("--check")) {
  let actual = "";
  try {
    actual = await readFile(TARGET, "utf8");
  } catch {
    // Missing target is a drift failure like any other.
  }
  if (actual !== expected) {
    console.error(`${TARGET} is out of date. Run: npm run sync:edge`);
    process.exit(1);
  }
  console.log("edge validator is in sync");
} else {
  await writeFile(TARGET, expected);
  console.log(`wrote ${TARGET}`);
}
