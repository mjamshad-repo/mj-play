import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

/** Pulls the `--name: value;` declarations out of one CSS block. */
function block(startPattern: RegExp): Record<string, string> {
  const match = startPattern.exec(css);
  if (!match) throw new Error(`Theme block not found: ${startPattern}`);
  const from = css.indexOf("{", match.index) + 1;
  let depth = 1;
  let i = from;
  while (i < css.length && depth > 0) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}") depth--;
    i++;
  }
  const body = css.slice(from, i - 1);
  const tokens: Record<string, string> = {};
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    const name = match[1];
    const value = match[2];
    if (name && value) tokens[name] = value.trim();
  }
  return tokens;
}

const light = block(/^:root \{/m);
const dark = block(/^:root\[data-theme="dark"\] \{/m);

/**
 * WCAG AA. 4.5 is the floor for body text; 3.0 applies to the deliberately
 * de-emphasised --ink-faint, which is only ever used for supporting labels.
 */
const PAIRS: Array<{ fg: string; bg: string; min: number }> = [
  { fg: "--ink", bg: "--ground", min: 4.5 },
  { fg: "--ink", bg: "--surface", min: 4.5 },
  { fg: "--ink", bg: "--surface-raised", min: 4.5 },
  { fg: "--ink-soft", bg: "--surface", min: 4.5 },
  { fg: "--ink-faint", bg: "--surface", min: 3 },
  { fg: "--brand-ink", bg: "--brand-soft", min: 4.5 },
  { fg: "--accent", bg: "--accent-soft", min: 4.5 },
  { fg: "--success", bg: "--success-soft", min: 4.5 },
  { fg: "--warn", bg: "--warn-soft", min: 4.5 },
  { fg: "--danger", bg: "--danger-soft", min: 4.5 },
];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme contrast", (_name, tokens) => {
  it.each(PAIRS)("$fg on $bg clears $min:1", ({ fg, bg, min }) => {
    const ratio = contrastRatio(tokens[fg]!, tokens[bg]!);
    expect(ratio).toBeGreaterThanOrEqual(min);
  });
});

describe("CTA gradient", () => {
  // Regression guard: the decorative gradient ends in tangerine at 2.65:1
  // against white, so it must never become the button background again.
  it("keeps every stop legible under white label text", () => {
    const stops = light["--gradient-cta"]!.match(/#[0-9a-fA-F]{6}/g) ?? [];
    expect(stops.length).toBeGreaterThanOrEqual(2);
    for (const stop of stops) {
      expect(contrastRatio(stop, light["--gradient-cta-ink"]!)).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it("is the gradient the primary button actually uses", () => {
    const styles = readFileSync(
      join(process.cwd(), "src/components/ui/buttonStyles.ts"),
      "utf8",
    );
    expect(styles).toContain("var(--gradient-cta)");
    expect(styles).not.toContain("var(--gradient-candy)");
  });
});

describe("token discipline", () => {
  it("defines every dark token that light defines", () => {
    const themed = Object.keys(light).filter(
      (k) => !k.startsWith("--gradient-cta") && !k.startsWith("--radius"),
    );
    const missing = themed.filter((k) => !(k in dark));
    expect(missing).toEqual([]);
  });
});
