import { describe, expect, it } from "vitest";
import { clearLocalData, createLocalAdapter, exportLocalData } from "./localAdapter";
import { todayKey } from "./streak";

describe("local adapter", () => {
  it("creates an anonymous profile on first use", async () => {
    const profile = await createLocalAdapter().getProfile();
    expect(profile.isAnonymous).toBe(true);
    expect(profile.displayName.length).toBeGreaterThan(0);
    expect(profile.friendCode).toHaveLength(8);
  });

  it("keeps the same profile across adapter instances", async () => {
    const first = await createLocalAdapter().getProfile();
    const second = await createLocalAdapter().getProfile();
    expect(second.id).toBe(first.id);
  });

  it("updates the display name without changing identity", async () => {
    const adapter = createLocalAdapter();
    const before = await adapter.getProfile();
    const after = await adapter.updateProfile({ displayName: "Ada" });
    expect(after.displayName).toBe("Ada");
    expect(after.id).toBe(before.id);
  });

  it("tracks the best score per game", async () => {
    const adapter = createLocalAdapter();
    await adapter.submitScore({ gameId: "2048", score: 120, durationMs: 5000 });
    await adapter.submitScore({ gameId: "2048", score: 340, durationMs: 9000 });
    await adapter.submitScore({ gameId: "snake", score: 50, durationMs: 3000 });
    expect(await adapter.getBestScore("2048")).toBe(340);
    expect(await adapter.getBestScore("snake")).toBe(50);
  });

  it("returns null for a game never played", async () => {
    expect(await createLocalAdapter().getBestScore("flappy")).toBeNull();
  });

  it("orders the leaderboard best first and only for that game", async () => {
    const adapter = createLocalAdapter();
    for (const score of [10, 90, 50]) {
      await adapter.submitScore({ gameId: "snake", score, durationMs: 1000 });
    }
    await adapter.submitScore({ gameId: "2048", score: 999, durationMs: 1000 });
    const board = await adapter.getLeaderboard("snake", "global");
    expect(board.map((e) => e.score)).toEqual([90, 50, 10]);
  });

  it("stores and reads back a daily result", async () => {
    const adapter = createLocalAdapter();
    const day = todayKey();
    await adapter.saveDailyResult({
      puzzleDate: day,
      guesses: 4,
      solved: true,
      pattern: "🟩",
    });
    expect(await adapter.getDailyResult(day)).toMatchObject({ guesses: 4, solved: true });
  });

  it("advances the streak only on a solve", async () => {
    const adapter = createLocalAdapter();
    await adapter.saveDailyResult({
      puzzleDate: todayKey(),
      guesses: 6,
      solved: false,
      pattern: "",
    });
    expect((await adapter.getStreak()).currentStreak).toBe(0);

    await adapter.saveDailyResult({
      puzzleDate: todayKey(),
      guesses: 3,
      solved: true,
      pattern: "🟩",
    });
    expect((await adapter.getStreak()).currentStreak).toBe(1);
  });

  it("exports everything needed to migrate into an account", async () => {
    const adapter = createLocalAdapter();
    await adapter.getProfile();
    await adapter.submitScore({ gameId: "2048", score: 77, durationMs: 4000 });
    const exported = exportLocalData();
    expect(exported.profile).not.toBeNull();
    expect(exported.scores).toHaveLength(1);
  });

  it("clears cleanly", async () => {
    const adapter = createLocalAdapter();
    await adapter.submitScore({ gameId: "2048", score: 5, durationMs: 1000 });
    clearLocalData();
    expect(exportLocalData().scores).toHaveLength(0);
  });
});

describe("stats", () => {
  it("counts plays per game and Ludo wins", async () => {
    const adapter = createLocalAdapter();
    await adapter.recordPlay("snake", { won: false });
    await adapter.recordPlay("snake", { won: false });
    await adapter.recordPlay("ludo", { won: true });
    await adapter.recordPlay("ludo", { won: false });

    const stats = await adapter.getStats();
    expect(stats.plays.snake).toBe(2);
    expect(stats.plays.ludo).toBe(2);
    expect(stats.ludoWins).toBe(1);
  });

  it("derives bests from submitted scores", async () => {
    const adapter = createLocalAdapter();
    await adapter.submitScore({ gameId: "2048", score: 100, durationMs: 5000 });
    await adapter.submitScore({ gameId: "2048", score: 900, durationMs: 9000 });
    expect((await adapter.getStats()).bests["2048"]).toBe(900);
  });

  it("counts only solved daily puzzles", async () => {
    const adapter = createLocalAdapter();
    await adapter.saveDailyResult({
      puzzleDate: "2026-09-05",
      guesses: 6,
      solved: false,
      pattern: "",
    });
    await adapter.saveDailyResult({
      puzzleDate: "2026-09-06",
      guesses: 3,
      solved: true,
      pattern: "🟩",
    });
    expect((await adapter.getStats()).dailySolves).toBe(1);
  });

  it("starts empty for a new player", async () => {
    const stats = await createLocalAdapter().getStats();
    expect(stats.plays).toEqual({});
    expect(stats.ludoWins).toBe(0);
    expect(stats.dailySolves).toBe(0);
  });
});
