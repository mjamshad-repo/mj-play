import { describe, expect, it } from "vitest";
import { checkRateLimit, GAME_LIMITS, RATE_LIMIT, validateSubmission } from "./validate";

const valid = { gameId: "2048", score: 2048, durationMs: 120_000 };

describe("validateSubmission", () => {
  it("accepts an ordinary round", () => {
    expect(validateSubmission(valid)).toEqual({ ok: true });
  });

  it("rejects a game it does not know", () => {
    expect(validateSubmission({ ...valid, gameId: "chess" })).toEqual({
      ok: false,
      reason: "unknown-game",
    });
  });

  it("rejects a negative score", () => {
    expect(validateSubmission({ ...valid, score: -4 }).ok).toBe(false);
  });

  it("rejects a non-integer score", () => {
    expect(validateSubmission({ ...valid, score: 12.5 })).toEqual({
      ok: false,
      reason: "not-an-integer",
    });
  });

  it("rejects a score above what the game can produce", () => {
    expect(validateSubmission({ ...valid, score: 9_000_000 })).toEqual({
      ok: false,
      reason: "above-maximum",
    });
  });

  it("rejects a round that finished implausibly fast", () => {
    expect(validateSubmission({ ...valid, durationMs: 500 })).toEqual({
      ok: false,
      reason: "too-fast",
    });
  });

  it("rejects a score the clock could not have produced", () => {
    // 2,000 points in five seconds of Snake is 400/s against a cap of 15.
    expect(
      validateSubmission({ gameId: "snake", score: 2000, durationMs: 5_000 }),
    ).toEqual({ ok: false, reason: "impossible-rate" });
  });

  it("rejects a score that is not a multiple of the game's step", () => {
    // 2048 merges always award a power of two, so every score is divisible by 4.
    expect(validateSubmission({ ...valid, score: 2049 })).toEqual({
      ok: false,
      reason: "wrong-step",
    });
    expect(
      validateSubmission({ gameId: "snake", score: 15, durationMs: 60_000 }),
    ).toEqual({
      ok: false,
      reason: "wrong-step",
    });
  });

  it("accepts a genuine maximum-effort round for every game", () => {
    for (const [gameId, limits] of Object.entries(GAME_LIMITS)) {
      const score = limits.scoreStep
        ? limits.maxScore - (limits.maxScore % limits.scoreStep)
        : limits.maxScore;
      const durationMs = Math.ceil((score / limits.maxScorePerSecond) * 1000) + 1000;
      expect(validateSubmission({ gameId, score, durationMs })).toEqual({ ok: true });
    }
  });

  it("accepts a zero score", () => {
    // Losing immediately is a real outcome and must still be recordable.
    expect(validateSubmission({ gameId: "flappy", score: 0, durationMs: 4_000 })).toEqual(
      {
        ok: true,
      },
    );
  });
});

describe("checkRateLimit", () => {
  it("allows submissions under the limit", () => {
    expect(checkRateLimit([], 1000).allowed).toBe(true);
  });

  it("blocks once the window is full", () => {
    const now = 1_000_000;
    const timestamps = Array.from({ length: RATE_LIMIT.maxSubmissions }, () => now - 100);
    expect(checkRateLimit(timestamps, now).allowed).toBe(false);
  });

  it("forgets timestamps outside the window", () => {
    const now = 1_000_000;
    const old = Array.from(
      { length: RATE_LIMIT.maxSubmissions },
      () => now - RATE_LIMIT.windowMs - 1,
    );
    const result = checkRateLimit(old, now);
    expect(result.allowed).toBe(true);
    expect(result.keep).toEqual([now]);
  });

  it("records the new submission when allowed", () => {
    const result = checkRateLimit([500], 1000);
    expect(result.keep).toEqual([500, 1000]);
  });
});
