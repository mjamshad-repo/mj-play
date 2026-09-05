import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import {
  applyMove,
  applyRoll,
  canMoveToken,
  COLORS,
  ENTRY,
  hasFinished,
  HOME_PROGRESS,
  legalMoves,
  newGame,
  nextPlayer,
  ringCell,
  rollDice,
  SAFE_CELLS,
  YARD,
  type Color,
  type LudoState,
} from "./rules";

/** Places specific tokens; everything else stays in the yard. */
function board(
  positions: Partial<Record<string, number>>,
  overrides: Partial<LudoState> = {},
): LudoState {
  const base = newGame();
  return {
    ...base,
    tokens: base.tokens.map((t) => ({ ...t, progress: positions[t.id] ?? YARD })),
    ...overrides,
  };
}

const move = (state: LudoState, dice: number, id: string) =>
  applyMove({ ...state, dice, phase: "move" }, id);

describe("setup", () => {
  it("gives every player four tokens in the yard", () => {
    const state = newGame();
    expect(state.tokens).toHaveLength(16);
    expect(state.tokens.every((t) => t.progress === YARD)).toBe(true);
  });

  it("refuses a single-player game", () => {
    expect(() => newGame(["red"])).toThrow();
  });

  it("spaces the four entry squares evenly around the ring", () => {
    expect(Object.values(ENTRY).sort((a, b) => a - b)).toEqual([0, 13, 26, 39]);
  });
});

describe("dice", () => {
  it("only ever produces 1 to 6", () => {
    const rng = createRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 3000; i++) {
      const value = rollDice(rng);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
      seen.add(value);
    }
    expect(seen.size).toBe(6);
  });
});

describe("leaving the yard", () => {
  it("needs a six", () => {
    const state = newGame();
    expect(canMoveToken({ ...state, phase: "move" }, state.tokens[0]!, 3)).toBe(false);
    expect(canMoveToken({ ...state, phase: "move" }, state.tokens[0]!, 6)).toBe(true);
  });

  it("places the token on its own entry square", () => {
    const state = newGame();
    const result = move(state, 6, "red-0");
    const token = result.state.tokens.find((t) => t.id === "red-0")!;
    expect(token.progress).toBe(0);
    expect(ringCell(token)).toBe(ENTRY.red);
    expect(result.events[0]).toEqual({ type: "entered", token: "red-0" });
  });

  it("passes the turn when a non-six leaves nothing playable", () => {
    const state = applyRoll(newGame(), 4);
    expect(state.turn).toBe("green");
    expect(state.phase).toBe("roll");
  });

  it("re-rolls rather than passing when a six leaves nothing playable", () => {
    // Everything already home: a six is unusable but must not cost the turn.
    const state = board(
      Object.fromEntries(
        COLORS.flatMap((c) => [0, 1, 2, 3].map((i) => [`${c}-${i}`, HOME_PROGRESS])),
      ),
    );
    const rolled = applyRoll({ ...state, phase: "roll", winners: [] }, 6);
    expect(rolled.turn).toBe("red");
  });
});

describe("movement", () => {
  it("advances by the dice value", () => {
    const state = board({ "red-0": 10 });
    expect(
      move(state, 3, "red-0").state.tokens.find((t) => t.id === "red-0")!.progress,
    ).toBe(13);
  });

  it("requires an exact roll to reach home", () => {
    const state = board({ "red-0": 55 });
    expect(canMoveToken({ ...state, phase: "move" }, state.tokens[0]!, 3)).toBe(false);
    expect(canMoveToken({ ...state, phase: "move" }, state.tokens[0]!, 2)).toBe(true);
  });

  it("cannot move a token that is already home", () => {
    const state = board({ "red-0": HOME_PROGRESS });
    expect(canMoveToken({ ...state, phase: "move" }, state.tokens[0]!, 1)).toBe(false);
  });

  it("cannot move another player's token", () => {
    const state = board({ "green-0": 10 });
    const green = state.tokens.find((t) => t.id === "green-0")!;
    expect(canMoveToken({ ...state, phase: "move", turn: "red" }, green, 3)).toBe(false);
  });

  it("keeps home-column progress private to its own colour", () => {
    // Two tokens on the same home-column index are not on the same board cell.
    const red = { id: "red-0", color: "red" as Color, progress: 54 };
    const green = { id: "green-0", color: "green" as Color, progress: 54 };
    expect(ringCell(red)).toBeNull();
    expect(ringCell(green)).toBeNull();
  });
});

describe("captures", () => {
  it("sends an opponent on the same ring cell back to the yard", () => {
    // green-0 at progress 1 sits on ring cell 14; red must land on 14 too.
    const state = board({ "red-0": 14, "green-0": 1 });
    const result = move(state, 0, "red-0");
    expect(result.state.tokens.find((t) => t.id === "green-0")!.progress).toBe(YARD);
    expect(result.events.some((e) => e.type === "captured")).toBe(true);
  });

  it("never captures on a safe cell", () => {
    // Ring cell 8 is a star square.
    const state = board({ "red-0": 8, "green-0": 47 });
    expect(ringCell(state.tokens.find((t) => t.id === "green-0")!)).toBe(8);
    const result = move(state, 0, "red-0");
    expect(result.state.tokens.find((t) => t.id === "green-0")!.progress).toBe(47);
  });

  it("never captures its own colour", () => {
    const state = board({ "red-0": 10, "red-1": 10 });
    const result = move(state, 0, "red-0");
    expect(result.state.tokens.find((t) => t.id === "red-1")!.progress).toBe(10);
  });

  it("earns another turn", () => {
    const state = board({ "red-0": 14, "green-0": 1 });
    expect(move(state, 0, "red-0").state.turn).toBe("red");
  });

  it("marks all four entries and all four stars as safe", () => {
    expect([...SAFE_CELLS].sort((a, b) => a - b)).toEqual([0, 8, 13, 21, 26, 34, 39, 47]);
  });
});

describe("turn order", () => {
  it("passes to the next player after an ordinary move", () => {
    const state = board({ "red-0": 10 });
    expect(move(state, 3, "red-0").state.turn).toBe("green");
  });

  it("grants another turn on a six", () => {
    const state = board({ "red-0": 10 });
    expect(move(state, 6, "red-0").state.turn).toBe("red");
  });

  it("grants another turn for getting a token home", () => {
    const state = board({ "red-0": 55 });
    expect(move(state, 2, "red-0").state.turn).toBe("red");
  });

  it("forfeits the turn after three sixes in a row", () => {
    const state = board({ "red-0": 10 }, { consecutiveSixes: 2, phase: "roll" });
    const rolled = applyRoll(state, 6);
    expect(rolled.turn).toBe("green");
    expect(rolled.consecutiveSixes).toBe(0);
  });

  it("resets the six streak on any other roll", () => {
    const state = board({ "red-0": 10 }, { consecutiveSixes: 2, phase: "roll" });
    expect(applyRoll(state, 4).consecutiveSixes).toBe(0);
  });

  it("skips players who have already finished", () => {
    const state = board({ "red-0": 10 }, { winners: ["green"] });
    expect(nextPlayer(state, "red")).toBe("yellow");
  });
});

describe("winning", () => {
  it("recognises a finished colour", () => {
    const state = board({
      "red-0": HOME_PROGRESS,
      "red-1": HOME_PROGRESS,
      "red-2": HOME_PROGRESS,
      "red-3": HOME_PROGRESS,
    });
    expect(hasFinished(state, "red")).toBe(true);
  });

  it("records the finishing order and emits a won event", () => {
    const state = board({
      "red-0": HOME_PROGRESS,
      "red-1": HOME_PROGRESS,
      "red-2": HOME_PROGRESS,
      "red-3": 55,
    });
    const result = move(state, 2, "red-3");
    expect(result.state.winners).toEqual(["red"]);
    expect(result.events.some((e) => e.type === "won")).toBe(true);
  });

  it("ends the game when only one player is left", () => {
    const finished = (c: Color) =>
      Object.fromEntries([0, 1, 2, 3].map((i) => [`${c}-${i}`, HOME_PROGRESS]));
    const state = board(
      {
        ...finished("green"),
        ...finished("yellow"),
        "red-0": HOME_PROGRESS,
        "red-1": HOME_PROGRESS,
        "red-2": HOME_PROGRESS,
        "red-3": 55,
      },
      { winners: ["green", "yellow"] },
    );
    expect(move(state, 2, "red-3").state.phase).toBe("over");
  });
});

describe("legal moves", () => {
  it("is empty before a roll", () => {
    expect(legalMoves(newGame())).toEqual([]);
  });

  it("lists only the current player's movable tokens", () => {
    const state = board({ "red-0": 10, "red-1": 56, "green-0": 10 });
    const moves = legalMoves({ ...state, dice: 3, phase: "move" });
    expect(moves.map((t) => t.id)).toEqual(["red-0"]);
  });
});

describe("full game", () => {
  it("plays to completion without reaching an illegal state", () => {
    const rng = createRng(20260905);
    let state = newGame();
    let guard = 0;

    while (state.phase !== "over" && guard < 200000) {
      guard += 1;
      if (state.phase === "roll") {
        state = applyRoll(state, rollDice(rng));
        continue;
      }
      const moves = legalMoves(state);
      expect(moves.length).toBeGreaterThan(0);
      // Furthest-first keeps the game progressing toward an end.
      const choice = moves.reduce((best, t) => (t.progress > best.progress ? t : best));
      const before = state;
      state = applyMove(state, choice.id).state;
      expect(state).not.toBe(before);

      for (const token of state.tokens) {
        expect(token.progress).toBeGreaterThanOrEqual(YARD);
        expect(token.progress).toBeLessThanOrEqual(HOME_PROGRESS);
      }
    }

    expect(state.phase).toBe("over");
    expect(state.winners.length).toBeGreaterThanOrEqual(COLORS.length - 1);
  });

  it("never lets two different colours share an unsafe ring cell", () => {
    const rng = createRng(7);
    let state = newGame();
    for (let i = 0; i < 20000 && state.phase !== "over"; i++) {
      if (state.phase === "roll") {
        state = applyRoll(state, rollDice(rng));
        continue;
      }
      const moves = legalMoves(state);
      state = applyMove(state, moves[0]!.id).state;

      const byCell = new Map<number, Set<Color>>();
      for (const token of state.tokens) {
        const cell = ringCell(token);
        if (cell === null || SAFE_CELLS.has(cell)) continue;
        const set = byCell.get(cell) ?? new Set<Color>();
        set.add(token.color);
        byCell.set(cell, set);
      }
      for (const [, colors] of byCell) expect(colors.size).toBe(1);
    }
  });
});
