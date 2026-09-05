import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  emptyStats,
  isUnlocked,
  unlockedCount,
  type PlayerStats,
} from "./definitions";

const stats = (patch: Partial<PlayerStats>): PlayerStats => ({ ...emptyStats, ...patch });

describe("definitions", () => {
  it("has unique ids", () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });

  it("gives every achievement a title and description", () => {
    for (const a of ACHIEVEMENTS) {
      expect(a.title.length).toBeGreaterThan(0);
      expect(a.description.length).toBeGreaterThan(0);
    }
  });

  it("unlocks nothing for a brand new player", () => {
    expect(unlockedCount(emptyStats)).toBe(0);
  });

  it("keeps progress within 0..1 for absurd inputs", () => {
    const wild = stats({
      bests: { "2048": 1e9, snake: 1e9, flappy: 1e9 },
      longestStreak: 1e9,
      dailySolves: 1e9,
      ludoWins: 1e9,
      plays: { "2048": 1e9 },
    });
    for (const a of ACHIEVEMENTS) {
      const p = a.progress(wild);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }
  });

  it("never returns negative progress for negative stats", () => {
    const odd = stats({ longestStreak: -5, bests: { snake: -100 } });
    for (const a of ACHIEVEMENTS) {
      expect(a.progress(odd)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("unlocking", () => {
  it("awards the first round only after playing", () => {
    const first = ACHIEVEMENTS.find((a) => a.id === "first-round")!;
    expect(isUnlocked(first, emptyStats)).toBe(false);
    expect(isUnlocked(first, stats({ plays: { snake: 1 } }))).toBe(true);
  });

  it("awards a streak achievement from the longest, not the current", () => {
    const week = ACHIEVEMENTS.find((a) => a.id === "streak-7")!;
    // A player whose streak broke yesterday keeps what they earned.
    expect(isUnlocked(week, stats({ currentStreak: 0, longestStreak: 9 }))).toBe(true);
  });

  it("requires every game for the completionist badge", () => {
    const all = ACHIEVEMENTS.find((a) => a.id === "all-games")!;
    expect(isUnlocked(all, stats({ plays: { "2048": 1, snake: 1, flappy: 1 } }))).toBe(
      false,
    );
    expect(
      isUnlocked(all, stats({ plays: { "2048": 1, snake: 1, flappy: 1, ludo: 1 } })),
    ).toBe(true);
  });

  it("reports partial progress on the way", () => {
    const snake = ACHIEVEMENTS.find((a) => a.id === "snake-200")!;
    expect(snake.progress(stats({ bests: { snake: 100 } }))).toBeCloseTo(0.5);
  });

  it("cannot be unlocked without the underlying stat", () => {
    const ludo = ACHIEVEMENTS.find((a) => a.id === "ludo-win")!;
    expect(isUnlocked(ludo, stats({ plays: { ludo: 50 } }))).toBe(false);
    expect(isUnlocked(ludo, stats({ ludoWins: 1 }))).toBe(true);
  });
});
