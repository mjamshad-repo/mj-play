import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import {
  canMove,
  emptyState,
  isSerialisedState,
  move,
  newGame,
  spawn,
  type Direction,
  type GameState,
  type Tile,
} from "./engine";

/** Builds a state from a readable grid literal; 0 means empty. */
function fromGrid(grid: number[][], score = 0): GameState {
  const tiles: Tile[] = [];
  let id = 1;
  grid.forEach((row, r) =>
    row.forEach((value, c) => {
      if (value !== 0) tiles.push({ id: id++, value, row: r, col: c });
    }),
  );
  return { tiles, score, nextId: id, won: false };
}

function toGrid(state: GameState): number[][] {
  const grid = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => 0));
  for (const t of state.tiles) {
    if (!t.absorbed) grid[t.row]![t.col] = t.value;
  }
  return grid;
}

const after = (grid: number[][], dir: Direction) =>
  toGrid(move(fromGrid(grid), dir).state);

describe("sliding", () => {
  it("compacts a row to the left without merging unlike tiles", () => {
    expect(
      after(
        [
          [0, 2, 0, 4],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
        "left",
      )[0],
    ).toEqual([2, 4, 0, 0]);
  });

  it("compacts to the right", () => {
    expect(
      after(
        [
          [2, 0, 4, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
        "right",
      )[0],
    ).toEqual([0, 0, 2, 4]);
  });

  it("compacts upward", () => {
    const grid = after(
      [
        [0, 0, 0, 0],
        [2, 0, 0, 0],
        [0, 0, 0, 0],
        [4, 0, 0, 0],
      ],
      "up",
    );
    expect(grid.map((r) => r[0])).toEqual([2, 4, 0, 0]);
  });

  it("compacts downward", () => {
    const grid = after(
      [
        [2, 0, 0, 0],
        [0, 0, 0, 0],
        [4, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      "down",
    );
    expect(grid.map((r) => r[0])).toEqual([0, 0, 2, 4]);
  });

  it("reports no move when nothing can shift", () => {
    const outcome = move(
      fromGrid([
        [2, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 2],
      ]),
      "left",
    );
    expect(outcome.moved).toBe(false);
    expect(outcome.gained).toBe(0);
  });
});

describe("merging", () => {
  it("merges an equal pair and scores the new value", () => {
    const outcome = move(
      fromGrid([
        [2, 2, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ]),
      "left",
    );
    expect(toGrid(outcome.state)[0]).toEqual([4, 0, 0, 0]);
    expect(outcome.gained).toBe(4);
    expect(outcome.state.score).toBe(4);
  });

  it("merges each tile at most once per move", () => {
    // 2,2,2,2 must become 4,4 — never a single 8.
    const outcome = move(
      fromGrid([
        [2, 2, 2, 2],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ]),
      "left",
    );
    expect(toGrid(outcome.state)[0]).toEqual([4, 4, 0, 0]);
    expect(outcome.gained).toBe(8);
  });

  it("merges the pair nearest the direction of travel first", () => {
    // 4,4,8 moving left is 8,8 — not 4,12.
    expect(
      toGrid(
        move(
          fromGrid([
            [4, 4, 8, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
          ]),
          "left",
        ).state,
      )[0],
    ).toEqual([8, 8, 0, 0]);
  });

  it("does not merge across a different tile", () => {
    expect(
      toGrid(
        move(
          fromGrid([
            [2, 4, 2, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
          ]),
          "left",
        ).state,
      )[0],
    ).toEqual([2, 4, 2, 0]);
  });

  it("keeps the absorbed tile for one frame so the merge can animate", () => {
    const outcome = move(
      fromGrid([
        [2, 2, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ]),
      "left",
    );
    const absorbed = outcome.state.tiles.filter((t) => t.absorbed);
    expect(absorbed).toHaveLength(1);
    // It sits on top of its target, so it slides in rather than vanishing.
    expect(absorbed[0]!.col).toBe(0);
  });

  it("latches the win once 2048 appears", () => {
    const outcome = move(
      fromGrid([
        [1024, 1024, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ]),
      "left",
    );
    expect(outcome.state.won).toBe(true);
  });
});

describe("canMove", () => {
  it("is true while empty cells remain", () => {
    expect(
      canMove(
        fromGrid([
          [2, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ]),
      ),
    ).toBe(true);
  });

  it("is true on a full board with an adjacent pair", () => {
    expect(
      canMove(
        fromGrid([
          [2, 2, 4, 8],
          [4, 8, 16, 32],
          [2, 4, 8, 16],
          [4, 8, 16, 32],
        ]),
      ),
    ).toBe(true);
  });

  it("is false on a full board with no adjacent pair", () => {
    expect(
      canMove(
        fromGrid([
          [2, 4, 2, 4],
          [4, 2, 4, 2],
          [2, 4, 2, 4],
          [4, 2, 4, 2],
        ]),
      ),
    ).toBe(false);
  });
});

describe("spawning", () => {
  it("starts a game with exactly two tiles", () => {
    const state = newGame(createRng(1));
    expect(state.tiles.filter((t) => !t.absorbed)).toHaveLength(2);
  });

  it("only ever spawns a 2 or a 4", () => {
    const rng = createRng(7);
    let state = emptyState();
    for (let i = 0; i < 16; i++) state = spawn(state, rng);
    expect(state.tiles.every((t) => t.value === 2 || t.value === 4)).toBe(true);
  });

  it("never overfills the board", () => {
    const rng = createRng(11);
    let state = emptyState();
    for (let i = 0; i < 40; i++) state = spawn(state, rng);
    expect(state.tiles.filter((t) => !t.absorbed).length).toBeLessThanOrEqual(16);
  });

  it("clears absorbed tiles on the next spawn", () => {
    const merged = move(
      fromGrid([
        [2, 2, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ]),
      "left",
    ).state;
    expect(spawn(merged, createRng(2)).tiles.some((t) => t.absorbed)).toBe(false);
  });

  it("is reproducible for a given seed", () => {
    expect(toGrid(newGame(createRng(99)))).toEqual(toGrid(newGame(createRng(99))));
  });
});

describe("persistence", () => {
  it("round-trips through JSON", () => {
    const state = newGame(createRng(5));
    const parsed: unknown = JSON.parse(JSON.stringify(state));
    expect(isSerialisedState(parsed)).toBe(true);
  });

  it("rejects malformed stored state", () => {
    expect(isSerialisedState(null)).toBe(false);
    expect(isSerialisedState({ tiles: "nope", score: 0, nextId: 1, won: false })).toBe(
      false,
    );
    expect(
      isSerialisedState({ tiles: [{ id: 1 }], score: 0, nextId: 1, won: false }),
    ).toBe(false);
  });
});
