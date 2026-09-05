import { describe, expect, it } from "vitest";
import {
  evaluateGuess,
  keyboardState,
  MAX_GUESSES,
  sharePattern,
  shareText,
  shareTextFromTiles,
  type Tile,
} from "./scoring";

describe("evaluateGuess", () => {
  it("marks an exact match all correct", () => {
    expect(evaluateGuess("crane", "crane")).toEqual([
      "correct",
      "correct",
      "correct",
      "correct",
      "correct",
    ]);
  });

  it("marks a completely wrong guess all absent", () => {
    expect(evaluateGuess("crane", "spilt")).toEqual([
      "absent",
      "absent",
      "absent",
      "absent",
      "absent",
    ]);
  });

  it("marks misplaced letters present", () => {
    expect(evaluateGuess("crane", "nacre")).toEqual([
      "present",
      "present",
      "present",
      "present",
      "correct",
    ]);
  });

  it("does not over-credit a doubled letter in the guess", () => {
    // GEESE has three Es; ERASE has two. The third E must be absent.
    const tiles = evaluateGuess("erase", "geese");
    expect(tiles.filter((t) => t !== "absent")).toHaveLength(3);
    expect(tiles[4]).toBe("correct");
  });

  it("lets a later exact match consume the only copy of a letter", () => {
    // CRAWL has one L, at the last position. Guessing LOYAL, the final L is
    // exact, so the leading L must be absent rather than present.
    expect(evaluateGuess("crawl", "loyal")).toEqual([
      "absent",
      "absent",
      "absent",
      "present",
      "correct",
    ]);
  });

  it("credits only the first occurrence when the answer has one copy", () => {
    // SOLID has a single L; only the first L in LLAMA can be present.
    expect(evaluateGuess("solid", "llama")).toEqual([
      "present",
      "absent",
      "absent",
      "absent",
      "absent",
    ]);
  });

  it("handles a doubled letter in the answer but not the guess", () => {
    const tiles = evaluateGuess("abbey", "brave");
    expect(tiles[0]).toBe("present"); // b
    expect(tiles[2]).toBe("present"); // a
    expect(tiles[4]).toBe("present"); // e
  });

  it("is case-insensitive", () => {
    expect(evaluateGuess("CRANE", "crane").every((t) => t === "correct")).toBe(true);
  });
});

describe("keyboardState", () => {
  it("keeps the best result seen for each letter", () => {
    const state = keyboardState(["crane", "cheap"], "chase");
    expect(state.c).toBe("correct");
    expect(state.h).toBe("correct");
    expect(state.a).toBe("correct");
  });

  it("never downgrades a correct letter to present", () => {
    // First guess puts E exactly; a later guess misplaces it.
    const state = keyboardState(["crane", "eagle"], "crane");
    expect(state.e).toBe("correct");
  });

  it("marks letters that are not in the word absent", () => {
    expect(keyboardState(["spilt"], "crane").s).toBe("absent");
  });
});

describe("sharing", () => {
  it("renders a grid of one row per guess", () => {
    const pattern = sharePattern(["crane", "chase"], "chase");
    expect(pattern.split("\n")).toHaveLength(2);
  });

  it("never contains the answer", () => {
    const text = shareText("2026-09-06", ["crane", "chase"], "chase", true);
    expect(text.toLowerCase()).not.toContain("chase");
  });

  it("reports the guess count out of the maximum", () => {
    expect(shareText("2026-09-06", ["chase"], "chase", true)).toContain(
      `1/${MAX_GUESSES}`,
    );
  });

  it("marks an unsolved puzzle with an X", () => {
    const guesses = Array.from({ length: MAX_GUESSES }, () => "crane");
    expect(shareText("2026-09-06", guesses, "chase", false)).toContain(
      `X/${MAX_GUESSES}`,
    );
  });
});

describe("shareTextFromTiles", () => {
  it("builds the grid without ever seeing the answer", () => {
    const rows: Tile[][] = [
      ["absent", "present", "absent", "absent", "correct"],
      ["correct", "correct", "correct", "correct", "correct"],
    ];
    const text = shareTextFromTiles("2026-09-06", rows, true);
    expect(text).toContain("2/6");
    expect(text).toContain("⬜🟨⬜⬜🟩");
    expect(text).toContain("🟩🟩🟩🟩🟩");
  });

  it("marks a failed round with an X", () => {
    const rows: Tile[][] = Array.from({ length: 6 }, () =>
      Array.from({ length: 5 }, () => "absent" as Tile),
    );
    expect(shareTextFromTiles("2026-09-06", rows, false)).toContain("X/6");
  });
});
