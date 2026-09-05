/**
 * Copies the score validator into the Deno edge-function tree.
 *
 * The two runtimes cannot share a module directly — Deno resolves relative URLs
 * with extensions and has no access to the Next path aliases — so the file is
 * copied verbatim with a header marking it generated. `--check` fails when the
 * copy has drifted, which is what CI runs.
 */
import { readFile, writeFile } from "node:fs/promises";

const FILES = [
  {
    source: "src/lib/scores/validate.ts",
    target: "supabase/functions/_shared/validate.ts",
  },
  {
    source: "src/games/daily/scoring.ts",
    target: "supabase/functions/_shared/scoring.ts",
  },
  {
    source: "src/games/ludo/rules.ts",
    target: "supabase/functions/_shared/ludo-rules.ts",
  },
];

const header = (source) => `// GENERATED FILE — do not edit.
// Copied from ${source} by scripts/sync-edge-shared.mjs.
// Run \`npm run sync:edge\` after changing the source.

`;

const check = process.argv.includes("--check");
let drifted = false;

for (const { source, target } of FILES) {
  const expected = header(source) + (await readFile(source, "utf8"));
  if (check) {
    let actual = "";
    try {
      actual = await readFile(target, "utf8");
    } catch {
      // Missing target is a drift failure like any other.
    }
    if (actual !== expected) {
      console.error(`${target} is out of date. Run: npm run sync:edge`);
      drifted = true;
    }
  } else {
    await writeFile(target, expected);
    console.log(`wrote ${target}`);
  }
}

if (check) {
  if (drifted) process.exit(1);
  console.log("edge shared modules are in sync");
}
