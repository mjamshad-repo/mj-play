import { createRng } from "@/lib/rng";
import type { GameContext, GameModule } from "../types";
import {
  canMove,
  isSerialisedState,
  move,
  newGame,
  spawn,
  SIZE,
  type Direction,
  type GameState,
} from "./engine";
import { tileStyle } from "./tileStyle";

const STATE_KEY = "state";
const SPAWN_DELAY_MS = 90;
const SWIPE_THRESHOLD_PX = 24;

type Saved = { state: GameState; seedCounter: number };

export function createGame(): GameModule {
  let ctx: GameContext | null = null;
  let root: HTMLElement | null = null;
  let boardEl: HTMLDivElement | null = null;
  let undoEl: HTMLButtonElement | null = null;
  let styleEl: HTMLStyleElement | null = null;

  let state: GameState = newGame(createRng(1));
  let previous: GameState | null = null;
  let rng: () => number = createRng(1);
  let running = false;
  let spawnTimer: ReturnType<typeof setTimeout> | null = null;
  const tileEls = new Map<number, HTMLDivElement>();

  let pointerStart: { x: number; y: number } | null = null;

  function save() {
    ctx?.storage.set<Saved>(STATE_KEY, { state, seedCounter: 0 });
  }

  function render() {
    if (!boardEl) return;
    const live = new Set<number>();

    for (const tile of state.tiles) {
      live.add(tile.id);
      let el = tileEls.get(tile.id);
      if (!el) {
        el = boardEl.ownerDocument.createElement("div");
        el.className = "t2048-tile";
        boardEl.appendChild(el);
        tileEls.set(tile.id, el);
        if (tile.spawned) el.classList.add("is-spawned");
      }
      const style = tileStyle(tile.value);
      el.textContent = String(tile.value);
      el.style.setProperty("--r", String(tile.row));
      el.style.setProperty("--c", String(tile.col));
      el.style.background = style.background;
      el.style.color = style.color;
      el.style.fontSize = `calc(var(--cell) * ${style.fontScale} * 0.42)`;
      // Absorbed tiles sit under their target so the merge reads as a slide.
      el.style.zIndex = tile.absorbed ? "1" : "2";
      el.classList.toggle("is-merged", Boolean(tile.merged));
    }

    for (const [id, el] of tileEls) {
      if (!live.has(id)) {
        el.remove();
        tileEls.delete(id);
      }
    }

    if (undoEl) undoEl.disabled = previous === null;
  }

  function finishIfOver() {
    if (canMove(state)) return;
    running = false;
    ctx?.audio.play("lose");
    ctx?.gameOver({
      score: state.score,
      reason: "lost",
      detail: {
        highestTile: state.tiles.reduce((max, t) => Math.max(max, t.value), 0),
        won: state.won,
      },
    });
  }

  function applyMove(dir: Direction) {
    if (!running || !ctx) return;
    const before = state;
    const outcome = move(state, dir);
    if (!outcome.moved) return;

    previous = before;
    state = outcome.state;
    ctx.setScore(state.score);
    if (outcome.gained > 0) {
      ctx.audio.play("merge");
      ctx.haptics.tap();
    }
    render();

    // Let the slide finish before the new tile appears, otherwise it pops in
    // on top of tiles that are still moving.
    if (spawnTimer) clearTimeout(spawnTimer);
    spawnTimer = setTimeout(() => {
      state = spawn(state, rng);
      render();
      save();
      finishIfOver();
    }, SPAWN_DELAY_MS);
  }

  function undo() {
    if (!previous || !running) return;
    state = previous;
    previous = null;
    ctx?.setScore(state.score);
    // Ids are reused from the restored state, so drop every element and rebuild.
    for (const [, el] of tileEls) el.remove();
    tileEls.clear();
    render();
    save();
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const dir = KEY_DIRECTIONS[event.key];
    if (!dir) return;
    event.preventDefault();
    applyMove(dir);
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
    applyMove(
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up",
    );
  };

  return {
    init(container, context) {
      ctx = context;
      root = container;
      rng = createRng(context.seed);

      styleEl = container.ownerDocument.createElement("style");
      styleEl.textContent = CSS;
      container.appendChild(styleEl);

      const wrap = container.ownerDocument.createElement("div");
      wrap.className = "t2048-wrap";
      if (context.reducedMotion) wrap.classList.add("is-still");

      const frame = container.ownerDocument.createElement("div");
      frame.className = "t2048-frame";

      boardEl = container.ownerDocument.createElement("div");
      boardEl.className = "t2048-board";
      boardEl.setAttribute("role", "grid");
      boardEl.setAttribute("aria-label", "2048 board");
      for (let i = 0; i < SIZE * SIZE; i++) {
        const cell = container.ownerDocument.createElement("div");
        cell.className = "t2048-cell";
        boardEl.appendChild(cell);
      }

      undoEl = container.ownerDocument.createElement("button");
      undoEl.className = "t2048-undo";
      undoEl.textContent = "Undo";
      undoEl.addEventListener("click", undo);

      frame.appendChild(boardEl);
      wrap.append(frame, undoEl);
      container.appendChild(wrap);

      const saved = context.storage.get<Saved>(STATE_KEY);
      if (saved && isSerialisedState(saved.state) && canMove(saved.state)) {
        state = saved.state;
      } else {
        state = newGame(rng);
      }
      previous = null;
      context.setScore(state.score);
      render();
      running = true;

      boardEl.addEventListener("pointerdown", onPointerDown);
      boardEl.addEventListener("pointerup", onPointerUp);
      boardEl.ownerDocument.addEventListener("keydown", onKeyDown);
    },

    pause() {
      running = false;
    },

    resume() {
      running = true;
    },

    restart(seed) {
      rng = createRng(seed);
      state = newGame(rng);
      previous = null;
      for (const [, el] of tileEls) el.remove();
      tileEls.clear();
      ctx?.setScore(0);
      render();
      save();
      running = true;
    },

    destroy() {
      if (spawnTimer) clearTimeout(spawnTimer);
      spawnTimer = null;
      boardEl?.removeEventListener("pointerdown", onPointerDown);
      boardEl?.removeEventListener("pointerup", onPointerUp);
      boardEl?.ownerDocument.removeEventListener("keydown", onKeyDown);
      undoEl?.removeEventListener("click", undo);
      for (const [, el] of tileEls) el.remove();
      tileEls.clear();
      styleEl?.remove();
      root?.replaceChildren();
      boardEl = null;
      undoEl = null;
      styleEl = null;
      root = null;
      ctx = null;
      running = false;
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

/**
 * Scoped to .t2048-* and injected by the module, so the game owns its own
 * styling without leaking into the shell's Tailwind layer.
 */
const CSS = `
.t2048-wrap { display: flex; flex-direction: column; gap: 0.75rem; width: 100%; max-width: 26rem; }

/*
 * The frame owns the padding and establishes the container, so cqw resolves to
 * the board's own width. The board itself must stay padding-free: an absolutely
 * positioned tile is laid out against its container's padding box while grid
 * columns are sized from the content box, and any padding makes those two
 * disagree — which is what pushed tiles off the right edge.
 */
.t2048-frame {
  container-type: inline-size;
  padding: 2.5%;
  background: var(--surface-sunken);
  border-radius: 1rem;
}
.t2048-board {
  --gap: 2.5cqw;
  --cell: calc((100cqw - 3 * var(--gap)) / 4);
  position: relative; width: 100%; aspect-ratio: 1;
  display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--gap);
  touch-action: none;
}
.t2048-cell { background: var(--line); border-radius: 0.6rem; opacity: 0.55; }
.t2048-tile {
  position: absolute;
  width: var(--cell); height: var(--cell);
  left: calc(var(--c) * (var(--cell) + var(--gap)));
  top: calc(var(--r) * (var(--cell) + var(--gap)));
  display: flex; align-items: center; justify-content: center;
  border-radius: 0.6rem; font-weight: 800; font-variant-numeric: tabular-nums;
  line-height: 1;
  transition: left 90ms ease-out, top 90ms ease-out;
}
.t2048-tile.is-spawned { animation: t2048-appear 120ms ease-out; }
.t2048-tile.is-merged { animation: t2048-pop 140ms ease-out; }
.t2048-undo {
  align-self: flex-start; padding: 0.5rem 1rem; border-radius: 0.75rem;
  border: 1px solid var(--line); background: var(--surface); color: var(--ink);
  font-weight: 600; font-size: 0.9rem; min-height: 44px;
}
.t2048-undo:disabled { opacity: 0.4; }
@keyframes t2048-appear { from { transform: scale(0.4); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes t2048-pop { 0% { transform: scale(1); } 55% { transform: scale(1.14); } 100% { transform: scale(1); } }
.t2048-wrap.is-still .t2048-tile { transition: none; animation: none; }
`;
