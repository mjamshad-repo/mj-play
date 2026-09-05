import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import {
  COLS,
  isOpposite,
  newGame,
  placeFood,
  ROWS,
  step,
  tickInterval,
  turn,
  type Point,
  type SnakeState,
} from "./engine";

const rng = () => 0;

function withBody(body: Point[], extra: Partial<SnakeState> = {}): SnakeState {
  return {
    body,
    direction: "right",
    pending: null,
    food: { x: -1, y: -1 },
    score: 0,
    alive: true,
    growth: 0,
    ...extra,
  };
}

describe("movement", () => {
  it("advances the head one cell per step", () => {
    const s = withBody([
      { x: 5, y: 5 },
      { x: 4, y: 5 },
    ]);
    expect(step(s, rng, "solid").state.body[0]).toEqual({ x: 6, y: 5 });
  });

  it("keeps the body the same length when nothing is eaten", () => {
    const s = withBody([
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 3, y: 5 },
    ]);
    expect(step(s, rng, "solid").state.body).toHaveLength(3);
  });
});

describe("turning", () => {
  it("refuses a direct reversal into its own neck", () => {
    const s = withBody([
      { x: 5, y: 5 },
      { x: 4, y: 5 },
    ]);
    expect(turn(s, "left").pending).toBeNull();
  });

  it("accepts a perpendicular turn", () => {
    const s = withBody([{ x: 5, y: 5 }]);
    expect(turn(s, "up").pending).toBe("up");
  });

  it("cannot be reversed by two turns inside one tick", () => {
    // right -> up -> left within a tick would otherwise fold the snake back.
    const s = withBody([
      { x: 5, y: 5 },
      { x: 4, y: 5 },
    ]);
    const queued = turn(turn(s, "up"), "left");
    expect(queued.pending).toBe("up");
  });

  it("knows which directions oppose", () => {
    expect(isOpposite("up", "down")).toBe(true);
    expect(isOpposite("left", "up")).toBe(false);
  });
});

describe("walls", () => {
  it("kills on impact in solid mode", () => {
    const s = withBody([{ x: COLS - 1, y: 3 }]);
    const out = step(s, rng, "solid");
    expect(out.event).toBe("died");
    expect(out.state.alive).toBe(false);
  });

  it("wraps to the far edge in wrap mode", () => {
    const s = withBody([{ x: COLS - 1, y: 3 }]);
    expect(step(s, rng, "wrap").state.body[0]).toEqual({ x: 0, y: 3 });
  });

  it("wraps vertically too", () => {
    const s = withBody([{ x: 3, y: 0 }], { direction: "up" });
    expect(step(s, rng, "wrap").state.body[0]).toEqual({ x: 3, y: ROWS - 1 });
  });
});

describe("collision", () => {
  it("dies on running into a middle segment", () => {
    // Head moves down into (5,6), which is body[3] — not the tail, so it is
    // still occupied after the tail vacates.
    const s = withBody(
      [
        { x: 5, y: 5 },
        { x: 4, y: 5 },
        { x: 4, y: 6 },
        { x: 5, y: 6 },
        { x: 6, y: 6 },
      ],
      { direction: "down" },
    );
    expect(step(s, rng, "solid").event).toBe("died");
  });

  it("allows following its own vacating tail", () => {
    // The tail moves off the cell on the same tick, so this must not be a death.
    const s = withBody(
      [
        { x: 5, y: 5 },
        { x: 4, y: 5 },
        { x: 4, y: 6 },
        { x: 5, y: 6 },
      ],
      { direction: "down" },
    );
    expect(step(s, rng, "solid").event).not.toBe("died");
  });
});

describe("eating", () => {
  it("scores and grows over the following ticks", () => {
    const s = withBody(
      [
        { x: 5, y: 5 },
        { x: 4, y: 5 },
      ],
      { food: { x: 6, y: 5 } },
    );
    const first = step(s, createRng(1), "solid");
    expect(first.event).toBe("ate");
    expect(first.state.score).toBe(10);
    expect(first.state.body).toHaveLength(3);
  });

  it("never places food on the snake", () => {
    const body: Point[] = [];
    for (let y = 0; y < ROWS - 1; y++) {
      for (let x = 0; x < COLS; x++) body.push({ x, y });
    }
    const rngSeeded = createRng(5);
    for (let i = 0; i < 50; i++) {
      const food = placeFood(body, rngSeeded);
      expect(body.some((p) => p.x === food.x && p.y === food.y)).toBe(false);
    }
  });
});

describe("pacing", () => {
  it("speeds up as the snake grows, then plateaus", () => {
    const short = tickInterval(
      withBody([
        { x: 1, y: 1 },
        { x: 0, y: 1 },
        { x: 0, y: 0 },
      ]),
    );
    const long = tickInterval(
      withBody(Array.from({ length: 20 }, (_, i) => ({ x: i, y: 0 }))),
    );
    const huge = tickInterval(
      withBody(Array.from({ length: 120 }, (_, i) => ({ x: i % COLS, y: 0 }))),
    );
    expect(long).toBeLessThan(short);
    expect(huge).toBeGreaterThanOrEqual(70);
  });
});

describe("new game", () => {
  it("starts alive, length three, with food off the snake", () => {
    const s = newGame(createRng(9));
    expect(s.alive).toBe(true);
    expect(s.body).toHaveLength(3);
    expect(s.body.some((p) => p.x === s.food.x && p.y === s.food.y)).toBe(false);
  });

  it("is reproducible for a seed", () => {
    expect(newGame(createRng(4))).toEqual(newGame(createRng(4)));
  });
});
