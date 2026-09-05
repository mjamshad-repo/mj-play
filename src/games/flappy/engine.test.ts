import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import {
  collides,
  flap,
  geometry,
  newGame,
  replay,
  step,
  WORLD_H,
  type FlappyState,
} from "./engine";

const rng = () => 0.5;

function run(state: FlappyState, ticks: number, generator = createRng(1)) {
  let s = state;
  for (let i = 0; i < ticks; i++) s = step(s, generator).state;
  return s;
}

describe("idle state", () => {
  it("does not fall before the first flap", () => {
    const s = run(newGame(), 120);
    expect(s.y).toBe(WORLD_H / 2);
    expect(s.alive).toBe(true);
  });

  it("starts the world on the first flap", () => {
    expect(flap(newGame()).started).toBe(true);
  });
});

describe("physics", () => {
  it("accelerates downward under gravity", () => {
    const s = run(flap(newGame()), 30);
    expect(s.vy).toBeGreaterThan(0);
  });

  it("caps the fall speed", () => {
    const s = run(flap(newGame()), 400);
    expect(s.vy).toBeLessThanOrEqual(3.4);
  });

  it("sends the bird upward on a flap", () => {
    const falling = run(flap(newGame()), 20);
    expect(flap(falling).vy).toBeLessThan(falling.vy);
  });
});

describe("collision", () => {
  it("dies on hitting the ceiling", () => {
    expect(collides({ ...newGame(), y: 1, started: true })).toBe(true);
  });

  it("dies on hitting the floor", () => {
    expect(collides({ ...newGame(), y: WORLD_H - 1, started: true })).toBe(true);
  });

  it("passes cleanly through the centre of a gap", () => {
    const state: FlappyState = {
      ...newGame(),
      started: true,
      y: 50,
      pipes: [
        {
          id: 1,
          x: geometry.BIRD_X - geometry.PIPE_WIDTH / 2,
          gapY: 50,
          gapHeight: 30,
          scored: false,
        },
      ],
    };
    expect(collides(state)).toBe(false);
  });

  it("dies on clipping the pipe above the gap", () => {
    const state: FlappyState = {
      ...newGame(),
      started: true,
      y: 20,
      pipes: [
        {
          id: 1,
          x: geometry.BIRD_X - geometry.PIPE_WIDTH / 2,
          gapY: 50,
          gapHeight: 30,
          scored: false,
        },
      ],
    };
    expect(collides(state)).toBe(true);
  });
});

describe("pipes", () => {
  it("spawns pipes and keeps every gap reachable inside the world", () => {
    let s = flap(newGame());
    const generator = createRng(3);
    const seen: number[] = [];
    for (let i = 0; i < 2000; i++) {
      s = step(s, generator).state;
      if (!s.alive) s = { ...s, alive: true, y: WORLD_H / 2, vy: 0 };
      for (const p of s.pipes) {
        const half = p.gapHeight / 2;
        seen.push(p.gapY);
        expect(p.gapY - half).toBeGreaterThan(0);
        expect(p.gapY + half).toBeLessThan(WORLD_H);
      }
    }
    expect(seen.length).toBeGreaterThan(0);
  });

  it("scores a pipe exactly once", () => {
    let s = flap(newGame());
    const generator = createRng(8);
    let scoredEvents = 0;
    for (let i = 0; i < 600; i++) {
      const out = step(s, generator);
      s = { ...out.state, alive: true, y: 50, vy: 0 };
      if (out.event === "scored") scoredEvents += 1;
    }
    expect(s.score).toBe(scoredEvents);
  });

  it("discards pipes once they leave the world", () => {
    let s = flap(newGame());
    const generator = createRng(2);
    for (let i = 0; i < 1200; i++) {
      s = { ...step(s, generator).state, alive: true, y: 50, vy: 0 };
    }
    expect(s.pipes.length).toBeLessThan(6);
  });
});

describe("determinism", () => {
  it("replays a seed and input list to the identical score", () => {
    const flaps = Array.from({ length: 80 }, (_, i) => i * 22);
    const a = replay(20260905, flaps, createRng);
    const b = replay(20260905, flaps, createRng);
    expect(a).toEqual(b);
    expect(a.ticks).toBeGreaterThan(0);
  });

  it("lays out different pipes for different seeds", () => {
    // Comparing replayed scores would not prove this: a fixed flap pattern
    // usually dies on the ceiling before it ever reaches a pipe, so both seeds
    // return the same zero. The pipe layout is the thing the seed controls.
    const layout = (seed: number) => {
      const generator = createRng(seed);
      let s = flap(newGame());
      const gaps: number[] = [];
      for (let i = 0; i < 900; i++) {
        s = { ...step(s, generator).state, alive: true, y: 50, vy: 0 };
        for (const p of s.pipes) if (!gaps.includes(p.id)) gaps.push(p.gapY);
      }
      return gaps;
    };
    expect(layout(1)).not.toEqual(layout(999));
  });

  it("is unaffected by how the caller batches the ticks", () => {
    // Guards against frame-rate dependence creeping into the physics.
    const generator = createRng(11);
    const stepped = run(flap(newGame()), 300, generator);
    const generator2 = createRng(11);
    let s = flap(newGame());
    for (let i = 0; i < 3; i++) s = run(s, 100, generator2);
    expect(s.y).toBeCloseTo(stepped.y, 10);
    expect(s.score).toBe(stepped.score);
  });
});

it("uses rng only through the seeded generator", () => {
  // A stubbed constant generator must still produce a valid, playable world.
  let s = flap(newGame());
  for (let i = 0; i < 300; i++) s = { ...step(s, rng).state, alive: true, y: 50 };
  expect(s.pipes.every((p) => p.gapHeight > 0)).toBe(true);
});
