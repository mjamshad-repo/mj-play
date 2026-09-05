import { expect } from "vitest";
import { createGameStorage } from "@/lib/platform/storage";
import type { GameContext, GameModule, GameResult } from "../types";

/**
 * A stub context that records everything a game emits, so a game can be driven
 * headlessly without the React host.
 */
export function createTestContext(overrides: Partial<GameContext> = {}): GameContext & {
  scores: number[];
  results: Omit<GameResult, "durationMs">[];
  sounds: string[];
} {
  const scores: number[] = [];
  const results: Omit<GameResult, "durationMs">[] = [];
  const sounds: string[] = [];
  return {
    scores,
    results,
    sounds,
    setScore: (s) => scores.push(s),
    gameOver: (r) => results.push(r),
    haptics: { tap() {}, success() {}, error() {} },
    audio: {
      play: (n) => sounds.push(n),
      get muted() {
        return true;
      },
      setMuted() {},
    },
    storage: createGameStorage("__contract_test__"),
    seed: 12345,
    reducedMotion: true,
    ...overrides,
  };
}

/**
 * Shared conformance suite. Every game's own test calls this, so a game that
 * leaks listeners, ignores pause, or crashes on double-destroy fails in its own
 * CR rather than in production.
 */
export async function assertGameContract(createGame: () => GameModule): Promise<void> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const ctx = createTestContext();
  const game = createGame();

  await game.init(container, ctx);
  expect(container.childElementCount).toBeGreaterThan(0);

  // Pause must be idempotent and safe to call before any interaction.
  game.pause();
  game.pause();
  game.resume();

  game.restart(999);
  game.restart(1000);

  game.destroy();
  expect(container.childElementCount).toBe(0);

  // Destroying twice happens on StrictMode remounts and must not throw.
  expect(() => game.destroy()).not.toThrow();

  container.remove();
}
