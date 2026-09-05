import { describe, expect, it } from "vitest";
import { createRng, randomInt, shuffle } from "./rng";

describe("createRng", () => {
  it("is fully determined by its seed", () => {
    const a = createRng(12345);
    const b = createRng(12345);
    const seqA = Array.from({ length: 50 }, () => a());
    const seqB = Array.from({ length: 50 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it("diverges for different seeds", () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a()).not.toBe(b());
  });

  it("stays inside [0, 1)", () => {
    const rng = createRng(99);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("randomInt", () => {
  it("covers the inclusive range and never leaves it", () => {
    const rng = createRng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = randomInt(rng, 1, 6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect(seen.size).toBe(6);
  });
});

describe("shuffle", () => {
  it("permutes without losing or duplicating items", () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    const result = shuffle(createRng(3), [...items]);
    expect([...result].sort((a, b) => a - b)).toEqual(items);
  });

  it("is reproducible for a given seed", () => {
    const base = Array.from({ length: 20 }, (_, i) => i);
    expect(shuffle(createRng(42), [...base])).toEqual(shuffle(createRng(42), [...base]));
  });
});
