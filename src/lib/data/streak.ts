import type { Streak } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** UTC day key. The daily puzzle is the same for everyone, so it must be UTC. */
export function todayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function dayBefore(key: string): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
}

export const emptyStreak: Streak = {
  currentStreak: 0,
  longestStreak: 0,
  lastPlayedOn: null,
};

/**
 * Pure so the awkward cases are testable: playing twice in a day must not
 * double-count, and a missed day must reset rather than silently continue.
 */
export function advanceStreak(streak: Streak, playedOn: string): Streak {
  if (streak.lastPlayedOn === playedOn) return streak;

  const continues = streak.lastPlayedOn === dayBefore(playedOn);
  const current = continues ? streak.currentStreak + 1 : 1;

  return {
    currentStreak: current,
    longestStreak: Math.max(streak.longestStreak, current),
    lastPlayedOn: playedOn,
  };
}

/** A streak shown on a later day is stale once a day has been missed. */
export function streakAsOf(streak: Streak, today: string): Streak {
  if (streak.lastPlayedOn === null) return streak;
  if (streak.lastPlayedOn === today || streak.lastPlayedOn === dayBefore(today)) {
    return streak;
  }
  return { ...streak, currentStreak: 0 };
}
