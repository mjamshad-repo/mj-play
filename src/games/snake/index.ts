import { createRng } from "@/lib/rng";
import type { GameContext, GameModule } from "../types";
import {
  COLS,
  newGame,
  ROWS,
  step,
  tickInterval,
  turn,
  type Direction,
  type SnakeState,
  type WallMode,
} from "./engine";

const SWIPE_THRESHOLD_PX = 20;
const MODE_KEY = "wallMode";

export function createGame(): GameModule {
  let ctx: GameContext | null = null;
  let root: HTMLElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let c2d: CanvasRenderingContext2D | null = null;
  let modeButton: HTMLButtonElement | null = null;
  let styleEl: HTMLStyleElement | null = null;

  let state: SnakeState = newGame(createRng(1));
  let rng = createRng(1);
  let wallMode: WallMode = "wrap";
  let running = false;
  let raf = 0;
  let lastTick = 0;
  let cell = 16;

  let pointerStart: { x: number; y: number } | null = null;

  /** Reads live theme tokens so the canvas follows light/dark like the rest. */
  function palette() {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string, fallback: string) =>
      style.getPropertyValue(name).trim() || fallback;
    return {
      board: read("--surface-sunken", "#f4f1f9"),
      grid: read("--line-strong", "#d5cfe4"),
      snake: read("--brand", "#7c3aed"),
      head: read("--accent", "#b81a74"),
      food: read("--tangerine", "#fb7a28"),
    };
  }

  function resize() {
    if (!canvas) return;
    const width = canvas.clientWidth;
    if (width === 0) return;
    // Render at device resolution so the grid stays crisp on a phone.
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    cell = width / COLS;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(cell * ROWS * dpr);
    c2d = canvas.getContext("2d");
    c2d?.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function draw() {
    if (!c2d || !canvas) return;
    const colors = palette();
    const w = canvas.clientWidth;
    const h = cell * ROWS;

    c2d.fillStyle = colors.board;
    c2d.fillRect(0, 0, w, h);

    // A faint grid. Without it the board is an empty rectangle and there is no
    // way to judge how far away the food is, which is most of the game.
    c2d.strokeStyle = colors.grid;
    c2d.globalAlpha = 0.5;
    c2d.lineWidth = 1;
    c2d.beginPath();
    for (let col = 1; col < COLS; col++) {
      // Offset by half a pixel so a 1px line lands on a pixel, not across two.
      const x = Math.round(col * cell) + 0.5;
      c2d.moveTo(x, 0);
      c2d.lineTo(x, h);
    }
    for (let row = 1; row < ROWS; row++) {
      const y = Math.round(row * cell) + 0.5;
      c2d.moveTo(0, y);
      c2d.lineTo(w, y);
    }
    c2d.stroke();
    c2d.globalAlpha = 1;

    const radius = cell * 0.28;
    const inset = cell * 0.08;

    c2d.fillStyle = colors.food;
    roundRect(
      c2d,
      state.food.x * cell + inset,
      state.food.y * cell + inset,
      cell - inset * 2,
      cell - inset * 2,
      radius,
    );
    c2d.fill();

    // Tail first, so the head is drawn on top of the neck it overlaps.
    for (let index = state.body.length - 1; index >= 1; index--) {
      const segment = state.body[index]!;
      c2d.fillStyle = colors.snake;
      // Segments taper slightly toward the tail so direction reads at a glance.
      const shrink = inset + Math.min(cell * 0.12, index * 0.12);
      roundRect(
        c2d,
        segment.x * cell + shrink,
        segment.y * cell + shrink,
        cell - shrink * 2,
        cell - shrink * 2,
        radius,
      );
      c2d.fill();
    }

    drawHead(c2d, colors, inset);
  }

  /**
   * The head, with eyes and a tongue pointing the way it is travelling.
   *
   * Previously it was just another rounded square in a different colour, so
   * which end was the head only became apparent once it moved.
   */
  function drawHead(
    context: CanvasRenderingContext2D,
    colors: ReturnType<typeof palette>,
    inset: number,
  ) {
    const head = state.body[0];
    if (!head) return;

    const direction = state.pending ?? state.direction;
    const size = cell - inset * 2;
    const cx = head.x * cell + cell / 2;
    const cy = head.y * cell + cell / 2;

    const angle =
      direction === "right"
        ? 0
        : direction === "down"
          ? Math.PI / 2
          : direction === "left"
            ? Math.PI
            : -Math.PI / 2;

    context.save();
    context.translate(cx, cy);
    context.rotate(angle);

    // Rounder than a body segment, so the head reads as a head even at rest.
    context.fillStyle = colors.head;
    context.beginPath();
    context.roundRect(-size / 2, -size / 2, size, size, size * 0.42);
    context.fill();

    // Forked tongue, just in front of the snout.
    context.strokeStyle = colors.food;
    context.lineWidth = Math.max(1, size * 0.09);
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(size * 0.5, 0);
    context.lineTo(size * 0.78, 0);
    context.moveTo(size * 0.78, 0);
    context.lineTo(size * 0.95, -size * 0.14);
    context.moveTo(size * 0.78, 0);
    context.lineTo(size * 0.95, size * 0.14);
    context.stroke();

    const eyeOffsetX = size * 0.16;
    const eyeOffsetY = size * 0.22;
    const eyeRadius = size * 0.16;

    for (const sign of [-1, 1]) {
      context.fillStyle = "#ffffff";
      context.beginPath();
      context.arc(eyeOffsetX, sign * eyeOffsetY, eyeRadius, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = "#1a1524";
      context.beginPath();
      context.arc(
        eyeOffsetX + eyeRadius * 0.35,
        sign * eyeOffsetY,
        eyeRadius * 0.5,
        0,
        Math.PI * 2,
      );
      context.fill();
    }

    context.restore();
  }

  function roundRect(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) {
    context.beginPath();
    context.roundRect(x, y, Math.max(0, w), Math.max(0, h), r);
  }

  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    if (!running) return;
    if (now - lastTick < tickInterval(state)) return;
    lastTick = now;

    const outcome = step(state, rng, wallMode);
    state = outcome.state;

    if (outcome.event === "ate") {
      ctx?.setScore(state.score);
      ctx?.audio.play("score");
      ctx?.haptics.tap();
    }
    draw();

    if (outcome.event === "died") {
      running = false;
      ctx?.audio.play("lose");
      ctx?.gameOver({
        score: state.score,
        reason: "lost",
        detail: { length: state.body.length, wallMode },
      });
    }
  }

  function applyTurn(direction: Direction) {
    if (!running) return;
    state = turn(state, direction);
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const direction = KEY_DIRECTIONS[event.key];
    if (!direction) return;
    event.preventDefault();
    applyTurn(direction);
  };

  const onPointerDown = (event: PointerEvent) => {
    pointerStart = { x: event.clientX, y: event.clientY };
  };

  const onPointerUp = (event: PointerEvent) => {
    if (!pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD_PX) return;
    applyTurn(
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up",
    );
  };

  function setMode(next: WallMode) {
    wallMode = next;
    ctx?.storage.set(MODE_KEY, next);
    if (modeButton) {
      modeButton.textContent = next === "wrap" ? "Walls: off" : "Walls: on";
      modeButton.setAttribute("aria-pressed", String(next === "solid"));
    }
  }

  const onToggleMode = () => {
    // Changing the rules mid-round would be unfair, so this restarts.
    setMode(wallMode === "wrap" ? "solid" : "wrap");
    state = newGame(rng);
    ctx?.setScore(0);
    running = true;
    draw();
  };

  const onResize = () => resize();

  return {
    init(container, context) {
      ctx = context;
      root = container;
      rng = createRng(context.seed);

      styleEl = container.ownerDocument.createElement("style");
      styleEl.textContent = CSS;
      container.appendChild(styleEl);

      const wrap = container.ownerDocument.createElement("div");
      wrap.className = "snake-wrap";

      canvas = container.ownerDocument.createElement("canvas");
      canvas.className = "snake-canvas";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Snake board");

      modeButton = container.ownerDocument.createElement("button");
      modeButton.className = "snake-mode";
      modeButton.addEventListener("click", onToggleMode);

      wrap.append(canvas, modeButton);
      container.appendChild(wrap);

      wallMode = context.storage.get<WallMode>(MODE_KEY) ?? "wrap";
      setMode(wallMode);
      state = newGame(rng);
      context.setScore(0);

      resize();
      window.addEventListener("resize", onResize);
      canvas.addEventListener("pointerdown", onPointerDown);
      canvas.addEventListener("pointerup", onPointerUp);
      container.ownerDocument.addEventListener("keydown", onKeyDown);

      running = true;
      lastTick = 0;
      raf = requestAnimationFrame(loop);
    },

    pause() {
      running = false;
    },

    resume() {
      // Reset the clock, or the tick that was due while paused fires instantly.
      lastTick = performance.now();
      running = true;
    },

    restart(seed) {
      rng = createRng(seed);
      state = newGame(rng);
      ctx?.setScore(0);
      lastTick = 0;
      running = true;
      draw();
    },

    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      running = false;
      window.removeEventListener("resize", onResize);
      canvas?.removeEventListener("pointerdown", onPointerDown);
      canvas?.removeEventListener("pointerup", onPointerUp);
      modeButton?.removeEventListener("click", onToggleMode);
      root?.ownerDocument.removeEventListener("keydown", onKeyDown);
      styleEl?.remove();
      root?.replaceChildren();
      canvas = null;
      c2d = null;
      modeButton = null;
      styleEl = null;
      root = null;
      ctx = null;
      pointerStart = null;
    },
  };
}

const KEY_DIRECTIONS: Record<string, Direction | undefined> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  a: "left",
  s: "down",
  d: "right",
  W: "up",
  A: "left",
  S: "down",
  D: "right",
};

const CSS = `
.snake-wrap { display: flex; flex-direction: column; gap: 0.75rem; width: 100%; max-width: 26rem; }
.snake-canvas { width: 100%; display: block; border-radius: 1rem; touch-action: none; }
.snake-mode {
  align-self: flex-start; padding: 0.5rem 1rem; border-radius: 0.75rem; min-height: 44px;
  border: 1px solid var(--line); background: var(--surface); color: var(--ink);
  font-weight: 600; font-size: 0.9rem;
}
`;
