import { createRng } from "@/lib/rng";
import type { GameContext, GameModule } from "../types";
import {
  flap,
  geometry,
  newGame,
  step,
  TICK_MS,
  WORLD_H,
  WORLD_W,
  type FlappyState,
} from "./engine";

/** Never simulate more than this per frame, or a stall becomes a death spiral. */
const MAX_CATCHUP_TICKS = 6;

export function createGame(): GameModule {
  let ctx: GameContext | null = null;
  let root: HTMLElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let c2d: CanvasRenderingContext2D | null = null;
  let styleEl: HTMLStyleElement | null = null;
  let hintEl: HTMLParagraphElement | null = null;

  let state: FlappyState = newGame();
  let rng = createRng(1);
  let running = false;
  let raf = 0;
  let lastFrame = 0;
  let accumulator = 0;
  let scale = 3;
  let reducedMotion = false;

  /** Recorded for CR-06: (seed, flap ticks) replays the round exactly. */
  let seed = 1;
  let flapTicks: number[] = [];

  function palette() {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string, fallback: string) =>
      style.getPropertyValue(name).trim() || fallback;
    return {
      sky: read("--surface-sunken", "#f4f1f9"),
      far: read("--line", "#e8e4f0"),
      near: read("--line-strong", "#d5cfe4"),
      pipe: read("--brand", "#7c3aed"),
      bird: read("--tangerine", "#fb7a28"),
      ink: read("--ink", "#1a1524"),
    };
  }

  function resize() {
    if (!canvas) return;
    const width = canvas.clientWidth;
    if (width === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    scale = width / WORLD_W;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(WORLD_H * scale * dpr);
    c2d = canvas.getContext("2d");
    c2d?.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    draw();
  }

  function draw() {
    if (!c2d) return;
    const colors = palette();

    c2d.fillStyle = colors.sky;
    c2d.fillRect(0, 0, WORLD_W, WORLD_H);

    // Two parallax bands. Held still under reduced motion, where a scrolling
    // background is exactly the kind of thing that triggers discomfort.
    if (!reducedMotion) {
      drawBand(c2d, colors.far, 74, 9, state.tick * 0.12, 17);
      drawBand(c2d, colors.near, 82, 13, state.tick * 0.28, 23);
    } else {
      drawBand(c2d, colors.far, 74, 9, 0, 17);
      drawBand(c2d, colors.near, 82, 13, 0, 23);
    }

    c2d.fillStyle = colors.pipe;
    for (const pipe of state.pipes) {
      const half = pipe.gapHeight / 2;
      c2d.fillRect(pipe.x, 0, geometry.PIPE_WIDTH, pipe.gapY - half);
      c2d.fillRect(
        pipe.x,
        pipe.gapY + half,
        geometry.PIPE_WIDTH,
        WORLD_H - (pipe.gapY + half),
      );
    }

    drawBird(c2d, colors);
  }

  /**
   * A bird rather than a dot: body, wing, beak and eye, tilted by vertical
   * speed so a dive reads as a dive. A plain circle gave no sense of which way
   * it was pointing or how fast it was falling.
   */
  function drawBird(
    context: CanvasRenderingContext2D,
    colors: ReturnType<typeof palette>,
  ) {
    const r = geometry.BIRD_RADIUS;
    // Clamped so a long fall does not spin the sprite past vertical.
    const tilt = Math.max(-0.5, Math.min(1.0, state.vy / 4));

    context.save();
    context.translate(geometry.BIRD_X, state.y);
    context.rotate(tilt);

    // No fish-style notched tail: that silhouette is what made an earlier
    // version read as a fish. Just short feathers in the body colour.
    context.fillStyle = colors.bird;
    context.beginPath();
    context.moveTo(-r * 0.7, -r * 0.5);
    context.lineTo(-r * 1.25, -r * 0.6);
    context.lineTo(-r * 1.15, r * 0.05);
    context.lineTo(-r * 1.25, r * 0.6);
    context.lineTo(-r * 0.7, r * 0.5);
    context.closePath();
    context.fill();

    // Body: slightly taller than wide, which reads as a bird rather than a
    // torpedo.
    context.beginPath();
    context.ellipse(0, 0, r * 1.05, r, 0, 0, Math.PI * 2);
    context.fill();

    // Wing, high on the flank and angled up, so it reads as a wing rather than
    // a pale belly.
    context.fillStyle = "#ffffff";
    context.globalAlpha = 0.8;
    context.beginPath();
    context.moveTo(-r * 0.6, -r * 0.05);
    context.quadraticCurveTo(-r * 0.05, -r * 0.85, r * 0.4, -r * 0.15);
    context.quadraticCurveTo(-r * 0.05, r * 0.35, -r * 0.6, -r * 0.05);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;

    // Beak.
    context.fillStyle = "#f5b301";
    context.beginPath();
    context.moveTo(r * 0.85, -r * 0.2);
    context.lineTo(r * 1.75, r * 0.05);
    context.lineTo(r * 0.85, r * 0.3);
    context.closePath();
    context.fill();

    // Eye, forward and high.
    context.fillStyle = "#ffffff";
    context.beginPath();
    context.arc(r * 0.42, -r * 0.42, r * 0.36, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = colors.ink;
    context.beginPath();
    context.arc(r * 0.54, -r * 0.42, r * 0.18, 0, Math.PI * 2);
    context.fill();

    context.restore();
  }

  function drawBand(
    context: CanvasRenderingContext2D,
    color: string,
    top: number,
    height: number,
    offset: number,
    period: number,
  ) {
    context.fillStyle = color;
    const start = -((offset % period) + period) % period;
    for (let x = start; x < WORLD_W + period; x += period) {
      context.fillRect(x, top, period * 0.62, height);
    }
  }

  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    if (!running) {
      lastFrame = now;
      return;
    }
    if (lastFrame === 0) lastFrame = now;
    accumulator += now - lastFrame;
    lastFrame = now;

    let ticks = 0;
    while (accumulator >= TICK_MS && ticks < MAX_CATCHUP_TICKS) {
      accumulator -= TICK_MS;
      ticks += 1;
      const outcome = step(state, rng);
      state = outcome.state;

      if (outcome.event === "scored") {
        ctx?.setScore(state.score);
        ctx?.audio.play("score");
      }
      if (outcome.event === "died") {
        running = false;
        ctx?.audio.play("lose");
        ctx?.gameOver({
          score: state.score,
          reason: "lost",
          // Enough to re-simulate the round server-side.
          detail: { seed, flaps: flapTicks.join(","), ticks: state.tick },
        });
        break;
      }
    }
    if (accumulator > TICK_MS * MAX_CATCHUP_TICKS) accumulator = 0;
    draw();
  }

  function doFlap() {
    if (!running || !state.alive) return;
    if (!state.started && hintEl) hintEl.style.display = "none";
    flapTicks.push(state.tick);
    state = flap(state);
    ctx?.audio.play("tap");
    ctx?.haptics.tap();
  }

  const onPointerDown = (event: PointerEvent) => {
    event.preventDefault();
    doFlap();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== " " && event.key !== "ArrowUp") return;
    event.preventDefault();
    doFlap();
  };

  const onResize = () => resize();

  function reset(nextSeed: number) {
    seed = nextSeed;
    rng = createRng(nextSeed);
    flapTicks = [];
    state = newGame();
    accumulator = 0;
    lastFrame = 0;
    ctx?.setScore(0);
    if (hintEl) hintEl.style.display = "";
    draw();
  }

  return {
    init(container, context) {
      ctx = context;
      root = container;
      reducedMotion = context.reducedMotion;

      styleEl = container.ownerDocument.createElement("style");
      styleEl.textContent = CSS;
      container.appendChild(styleEl);

      const wrap = container.ownerDocument.createElement("div");
      wrap.className = "flappy-wrap";

      canvas = container.ownerDocument.createElement("canvas");
      canvas.className = "flappy-canvas";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Flappy board");

      hintEl = container.ownerDocument.createElement("p");
      hintEl.className = "flappy-hint";
      hintEl.textContent = "Tap to fly";

      wrap.append(canvas, hintEl);
      container.appendChild(wrap);

      reset(context.seed);
      resize();

      window.addEventListener("resize", onResize);
      canvas.addEventListener("pointerdown", onPointerDown);
      container.ownerDocument.addEventListener("keydown", onKeyDown);

      running = true;
      raf = requestAnimationFrame(loop);
    },

    pause() {
      running = false;
      accumulator = 0;
    },

    resume() {
      lastFrame = 0;
      accumulator = 0;
      running = true;
    },

    restart(nextSeed) {
      reset(nextSeed);
      running = true;
    },

    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      running = false;
      window.removeEventListener("resize", onResize);
      canvas?.removeEventListener("pointerdown", onPointerDown);
      root?.ownerDocument.removeEventListener("keydown", onKeyDown);
      styleEl?.remove();
      root?.replaceChildren();
      canvas = null;
      c2d = null;
      hintEl = null;
      styleEl = null;
      root = null;
      ctx = null;
    },
  };
}

const CSS = `
.flappy-wrap { position: relative; width: 100%; max-width: 26rem; }
.flappy-canvas { width: 100%; display: block; border-radius: 1rem; touch-action: none; }
.flappy-hint {
  position: absolute; inset-inline: 0; top: 30%;
  text-align: center; font-weight: 700; color: var(--ink-soft);
  pointer-events: none; margin: 0;
}
`;
