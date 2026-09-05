// GENERATED FILE — do not edit.
// Copied from src/lib/scores/validate.ts by scripts/sync-edge-shared.mjs.
// Run `npm run sync:edge` after changing the source.

/**
 * Score plausibility rules, shared by the client and the edge function.
 *
 * This does not stop a determined attacker — nothing running partly on the
 * client can. It stops the casual console-poke that otherwise ruins a public
 * leaderboard on day one, and it is deliberately cheap enough to run on every
 * submission.
 */

export type GameLimits = {
  /** Highest score any real round could produce. */
  maxScore: number;
  /** Rounds shorter than this could not have been played by a human. */
  minDurationMs: number;
  /** Fastest points-per-second a real player could sustain. */
  maxScorePerSecond: number;
  /** Score must be a multiple of this, where the game only awards fixed steps. */
  scoreStep?: number;
};

export const GAME_LIMITS: Record<string, GameLimits> = {
  // 2048: the theoretical maximum board is well under 4,000,000, and merges
  // always award a power of two, so every score is a multiple of 4.
  "2048": {
    maxScore: 4_000_000,
    minDurationMs: 3_000,
    maxScorePerSecond: 2_000,
    scoreStep: 4,
  },
  // Snake: 10 per apple, at most 286 apples on a 17x17 board.
  snake: {
    maxScore: 2_860,
    minDurationMs: 2_000,
    maxScorePerSecond: 15,
    scoreStep: 10,
  },
  // Flappy: one point per pipe, and pipes arrive no faster than one per ~1.2s.
  flappy: {
    maxScore: 10_000,
    minDurationMs: 1_000,
    maxScorePerSecond: 1,
  },
};

export type Submission = {
  gameId: string;
  score: number;
  durationMs: number;
};

export type Rejection =
  | "unknown-game"
  | "not-an-integer"
  | "negative"
  | "above-maximum"
  | "too-fast"
  | "impossible-rate"
  | "wrong-step"
  | "rate-limited";

export type ValidationResult = { ok: true } | { ok: false; reason: Rejection };

const ok: ValidationResult = { ok: true };
const reject = (reason: Rejection): ValidationResult => ({ ok: false, reason });

export function validateSubmission(submission: Submission): ValidationResult {
  const limits = GAME_LIMITS[submission.gameId];
  if (!limits) return reject("unknown-game");

  const { score, durationMs } = submission;
  if (!Number.isInteger(score) || !Number.isFinite(durationMs)) {
    return reject("not-an-integer");
  }
  if (score < 0) return reject("negative");
  if (score > limits.maxScore) return reject("above-maximum");
  if (durationMs < limits.minDurationMs) return reject("too-fast");

  if (limits.scoreStep && score % limits.scoreStep !== 0) return reject("wrong-step");

  const seconds = durationMs / 1000;
  if (score / seconds > limits.maxScorePerSecond) return reject("impossible-rate");

  return ok;
}

export const RATE_LIMIT = { maxSubmissions: 12, windowMs: 60_000 } as const;

/**
 * Sliding window over recent submission timestamps. Returns the timestamps to
 * keep, so the caller stores only what still matters.
 */
export function checkRateLimit(
  recentTimestamps: number[],
  now: number,
): { allowed: boolean; keep: number[] } {
  const keep = recentTimestamps.filter((t) => now - t < RATE_LIMIT.windowMs);
  if (keep.length >= RATE_LIMIT.maxSubmissions) return { allowed: false, keep };
  return { allowed: true, keep: [...keep, now] };
}
