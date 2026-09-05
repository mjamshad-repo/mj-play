/**
 * Fixed-timestep physics for the flappy-style arcade game.
 *
 * The simulation is advanced in whole ticks of TICK_MS and draws every random
 * value from the seeded generator, so a round is fully reproducible from
 * (seed, list of tick indices at which the player flapped). CR-06 uses that to
 * re-run a submitted score server-side instead of trusting the client.
 */

export const TICK_MS = 1000 / 60;

/** World units: a 100x100 box, scaled to the canvas at render time. */
export const WORLD_W = 100;
export const WORLD_H = 100;

const GRAVITY = 0.115;
const FLAP_IMPULSE = -2.05;
const MAX_FALL_SPEED = 3.4;
const BIRD_X = 26;
const BIRD_RADIUS = 3.2;

const PIPE_WIDTH = 13;
const PIPE_SPEED = 0.62;
const PIPE_SPACING = 46;
const GAP_MIN = 25;
const GAP_MAX = 32;
const GAP_MARGIN = 12;

export type Pipe = {
  id: number;
  x: number;
  /** Centre of the gap. */
  gapY: number;
  gapHeight: number;
  scored: boolean;
};

export type FlappyState = {
  y: number;
  vy: number;
  pipes: Pipe[];
  score: number;
  alive: boolean;
  tick: number;
  nextPipeId: number;
  /** Ticks until the next pipe spawns. */
  spawnIn: number;
  started: boolean;
};

export function newGame(): FlappyState {
  return {
    y: WORLD_H / 2,
    vy: 0,
    pipes: [],
    score: 0,
    alive: true,
    tick: 0,
    nextPipeId: 1,
    spawnIn: 0,
    started: false,
  };
}

/** The first flap starts the world; before that the bird hovers. */
export function flap(state: FlappyState): FlappyState {
  if (!state.alive) return state;
  return { ...state, vy: FLAP_IMPULSE, started: true };
}

function spawnPipe(state: FlappyState, rng: () => number): Pipe {
  const gapHeight = GAP_MIN + rng() * (GAP_MAX - GAP_MIN);
  const half = gapHeight / 2;
  const min = GAP_MARGIN + half;
  const max = WORLD_H - GAP_MARGIN - half;
  return {
    id: state.nextPipeId,
    x: WORLD_W + PIPE_WIDTH,
    gapY: min + rng() * (max - min),
    gapHeight,
    scored: false,
  };
}

export type TickEvent = "none" | "scored" | "died";

export function step(
  state: FlappyState,
  rng: () => number,
): { state: FlappyState; event: TickEvent } {
  if (!state.alive) return { state, event: "none" };
  if (!state.started) {
    // Idle hover: the round has not begun, so nothing can kill the player yet.
    return { state: { ...state, tick: state.tick + 1 }, event: "none" };
  }

  const vy = Math.min(MAX_FALL_SPEED, state.vy + GRAVITY);
  const y = state.y + vy;

  let pipes = state.pipes.map((p) => ({ ...p, x: p.x - PIPE_SPEED }));
  let spawnIn = state.spawnIn - 1;
  let nextPipeId = state.nextPipeId;

  if (spawnIn <= 0) {
    const pipe = spawnPipe({ ...state, nextPipeId }, rng);
    pipes.push(pipe);
    nextPipeId += 1;
    spawnIn = Math.round(PIPE_SPACING / PIPE_SPEED);
  }

  pipes = pipes.filter((p) => p.x + PIPE_WIDTH > -1);

  let score = state.score;
  let event: TickEvent = "none";
  for (const pipe of pipes) {
    if (!pipe.scored && pipe.x + PIPE_WIDTH < BIRD_X - BIRD_RADIUS) {
      pipe.scored = true;
      score += 1;
      event = "scored";
    }
  }

  const next: FlappyState = {
    ...state,
    y,
    vy,
    pipes,
    score,
    spawnIn,
    nextPipeId,
    tick: state.tick + 1,
  };

  if (collides(next)) {
    return { state: { ...next, alive: false }, event: "died" };
  }
  return { state: next, event };
}

export function collides(state: FlappyState): boolean {
  if (state.y - BIRD_RADIUS <= 0) return true;
  if (state.y + BIRD_RADIUS >= WORLD_H) return true;

  for (const pipe of state.pipes) {
    const withinX =
      BIRD_X + BIRD_RADIUS > pipe.x && BIRD_X - BIRD_RADIUS < pipe.x + PIPE_WIDTH;
    if (!withinX) continue;
    const half = pipe.gapHeight / 2;
    const aboveGap = state.y - BIRD_RADIUS < pipe.gapY - half;
    const belowGap = state.y + BIRD_RADIUS > pipe.gapY + half;
    if (aboveGap || belowGap) return true;
  }
  return false;
}

export const geometry = {
  BIRD_X,
  BIRD_RADIUS,
  PIPE_WIDTH,
} as const;

/**
 * Replays a round headlessly. Given the same seed and flap ticks it must
 * produce the same score every time, on any machine.
 */
export function replay(
  seed: number,
  flapTicks: number[],
  createRng: (seed: number) => () => number,
  maxTicks = 60 * 60 * 5,
): { score: number; ticks: number } {
  const rng = createRng(seed);
  const flaps = new Set(flapTicks);
  let state = newGame();
  while (state.alive && state.tick < maxTicks) {
    if (flaps.has(state.tick)) state = flap(state);
    state = step(state, rng).state;
  }
  return { score: state.score, ticks: state.tick };
}
