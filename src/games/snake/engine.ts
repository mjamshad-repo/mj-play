/**
 * Snake rules as a pure step function, so speed ramp, wrapping and self-collision
 * are all testable without a canvas or a render loop.
 */

export const COLS = 17;
export const ROWS = 17;

export type Point = { x: number; y: number };
export type Direction = "up" | "down" | "left" | "right";
export type WallMode = "wrap" | "solid";

export type SnakeState = {
  /** Head first. */
  body: Point[];
  direction: Direction;
  /** Applied on the next step; queued so two turns in one tick cannot reverse. */
  pending: Direction | null;
  food: Point;
  score: number;
  alive: boolean;
  /** Segments still to grow, so eating lengthens over the following ticks. */
  growth: number;
};

const DELTAS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function isOpposite(a: Direction, b: Direction): boolean {
  return DELTAS[a].x + DELTAS[b].x === 0 && DELTAS[a].y + DELTAS[b].y === 0;
}

export function placeFood(body: Point[], rng: () => number): Point {
  const taken = new Set(body.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!taken.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  // Board full means the player has won by filling it; caller ends the round.
  return free[Math.floor(rng() * free.length)] ?? { x: 0, y: 0 };
}

export function newGame(rng: () => number): SnakeState {
  const start: Point[] = [
    { x: 8, y: 8 },
    { x: 7, y: 8 },
    { x: 6, y: 8 },
  ];
  return {
    body: start,
    direction: "right",
    pending: null,
    food: placeFood(start, rng),
    score: 0,
    alive: true,
    growth: 0,
  };
}

/**
 * Queues a turn, ignoring reversals into the snake's own neck.
 *
 * At most one turn is accepted per tick. Queueing a second would let two fast
 * inputs — right then up then left — resolve into a reversal on the next step,
 * folding the snake into itself through no fault of the player.
 */
export function turn(state: SnakeState, next: Direction): SnakeState {
  if (state.pending !== null) return state;
  if (isOpposite(state.direction, next) || state.direction === next) return state;
  return { ...state, pending: next };
}

export type StepEvent = "ate" | "died" | "none";

export function step(
  state: SnakeState,
  rng: () => number,
  wallMode: WallMode,
): { state: SnakeState; event: StepEvent } {
  if (!state.alive) return { state, event: "none" };

  const direction = state.pending ?? state.direction;
  const delta = DELTAS[direction];
  const head = state.body[0]!;
  let next: Point = { x: head.x + delta.x, y: head.y + delta.y };

  const outside = next.x < 0 || next.y < 0 || next.x >= COLS || next.y >= ROWS;
  if (outside) {
    if (wallMode === "solid") {
      return {
        state: { ...state, direction, pending: null, alive: false },
        event: "died",
      };
    }
    next = { x: (next.x + COLS) % COLS, y: (next.y + ROWS) % ROWS };
  }

  const ate = next.x === state.food.x && next.y === state.food.y;
  const growth = ate ? state.growth + 1 : state.growth;

  // The tail vacates on the same tick unless the snake is growing, so following
  // your own tail is legal — which is what players expect.
  const body = [next, ...state.body];
  if (growth > 0) {
    // keep the tail this tick
  } else {
    body.pop();
  }

  const hitSelf = body.slice(1).some((p) => p.x === next.x && p.y === next.y);
  if (hitSelf) {
    return { state: { ...state, direction, pending: null, alive: false }, event: "died" };
  }

  return {
    state: {
      ...state,
      body,
      direction,
      pending: null,
      growth: Math.max(0, growth - 1),
      score: ate ? state.score + 10 : state.score,
      food: ate ? placeFood(body, rng) : state.food,
    },
    event: ate ? "ate" : "none",
  };
}

const BASE_TICK_MS = 190;
const FASTEST_TICK_MS = 70;

/** Speeds up with length, then plateaus so the game stays playable. */
export function tickInterval(state: SnakeState): number {
  const eaten = Math.max(0, state.body.length - 3);
  return Math.max(FASTEST_TICK_MS, BASE_TICK_MS - eaten * 5);
}
