import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/theme/contrast";
import { tileStyle } from "./tileStyle";

const VALUES = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];

describe("tileStyle", () => {
  it("keeps every tile label above the AA threshold", () => {
    for (const value of VALUES) {
      const { background, color } = tileStyle(value);
      expect(contrastRatio(background, color)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("shrinks the label as the number grows so it fits the cell", () => {
    expect(tileStyle(2).fontScale).toBeGreaterThan(tileStyle(128).fontScale);
    expect(tileStyle(128).fontScale).toBeGreaterThan(tileStyle(2048).fontScale);
  });

  it("produces a valid hex background for every value", () => {
    for (const value of VALUES) {
      expect(tileStyle(value).background).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe("ramp separation", () => {
  it("keeps consecutive tile values visually distinct", () => {
    const toRgb = (hex: string) =>
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const distance = (a: string, b: string) => {
      const [x, y] = [toRgb(a), toRgb(b)];
      return Math.hypot(...x.map((v, i) => v - y[i]!));
    };
    // 2, 4 and 8 previously rendered as near-identical pale tiles.
    for (let i = 0; i < VALUES.length - 2; i++) {
      const a = tileStyle(VALUES[i]!).background;
      const b = tileStyle(VALUES[i + 1]!).background;
      expect(distance(a, b)).toBeGreaterThan(20);
    }
  });
});
