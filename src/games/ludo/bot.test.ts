import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import { chooseMove, type Difficulty } from "./bot";
import {
  applyMove,
  applyRoll,
  HOME_PROGRESS,
  legalMoves,
  newGame,
  rollDice,
  YARD,
  type LudoState,
} from "./rules";

function board(positions: Record<string, number>, dice: number): LudoState {
  const base = newGame();
  return {
    ...base,
    tokens: base.tokens.map((t) => ({ ...t, progress: positions[t.id] ?? YARD })),
    dice,
    phase: "move",
  };
}

describe("chooseMove", () => {
  it("returns null when nothing is playable", () => {
    expect(chooseMove(newGame(), "hard", createRng(1))).toBeNull();
  });

  it("takes a capture when one is available", () => {
    // red-0 at 14 is on ring cell 14; green-0 at progress 1 is there too.
    // red-1 has a dull alternative move.
    const state = board({ "red-0": 14, "red-1": 5, "green-0": 1 }, 0);
    expect(chooseMove(state, "hard", createRng(1))).toBe("red-0");
  });

  it("brings a token home rather than shuffling on the ring", () => {
    const state = board({ "red-0": 55, "red-1": 10 }, 2);
    expect(chooseMove(state, "hard", createRng(1))).toBe("red-0");
  });

  it("prefers a safe square over an exposed one when otherwise equal", () => {
    // red-0 lands on ring cell 8 (a star); red-1 lands on an ordinary cell,
    // within reach of green-0.
    const state = board({ "red-0": 6, "red-1": 30, "green-0": 20 }, 2);
    expect(chooseMove(state, "hard", createRng(1))).toBe("red-0");
  });

  it("is deterministic for a given seed", () => {
    const state = board({ "red-0": 10, "red-1": 20, "red-2": 30 }, 3);
    for (const level of ["easy", "normal", "hard"] as Difficulty[]) {
      expect(chooseMove(state, level, createRng(9))).toBe(
        chooseMove(state, level, createRng(9)),
      );
    }
  });

  it("always returns a legal move at every difficulty", () => {
    const rng = createRng(4);
    for (const level of ["easy", "normal", "hard"] as Difficulty[]) {
      let state = newGame();
      for (let i = 0; i < 4000 && state.phase !== "over"; i++) {
        if (state.phase === "roll") {
          state = applyRoll(state, rollDice(rng));
          continue;
        }
        const id = chooseMove(state, level, rng)!;
        expect(legalMoves(state).map((t) => t.id)).toContain(id);
        state = applyMove(state, id).state;
      }
    }
  });
});

describe("difficulty", () => {
  /** Plays hard against the given level and returns how often hard wins. */
  function duel(opponent: Difficulty, games: number): number {
    let hardWins = 0;
    for (let g = 0; g < games; g++) {
      const rng = createRng(1000 + g);
      let state = newGame(["red", "green"]);
      let guard = 0;
      while (state.phase !== "over" && guard < 40000) {
        guard += 1;
        if (state.phase === "roll") {
          state = applyRoll(state, rollDice(rng));
          continue;
        }
        const level: Difficulty = state.turn === "red" ? "hard" : opponent;
        const id = chooseMove(state, level, rng)!;
        state = applyMove(state, id).state;
      }
      if (state.winners[0] === "red") hardWins += 1;
    }
    return hardWins / games;
  }

  it("makes hard beat easy clearly more often than chance", () => {
    // Ludo is dice-heavy, so the edge is real but not overwhelming.
    expect(duel("easy", 40)).toBeGreaterThan(0.6);
  });
});

describe("bot games", () => {
  it("finishes a four-bot game", () => {
    const rng = createRng(2026);
    let state = newGame();
    let guard = 0;
    while (state.phase !== "over" && guard < 100000) {
      guard += 1;
      if (state.phase === "roll") {
        state = applyRoll(state, rollDice(rng));
        continue;
      }
      state = applyMove(state, chooseMove(state, "normal", rng)!).state;
    }
    expect(state.phase).toBe("over");
    expect(
      state.tokens.filter((t) => t.progress === HOME_PROGRESS).length,
    ).toBeGreaterThanOrEqual(12);
  });
});
