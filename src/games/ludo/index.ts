import { createRng } from "@/lib/rng";
import type { GameContext, GameModule } from "../types";
import { cellFor, GRID, HOME_COLUMN, QUADRANT, RING, SAFE_RING_CELLS } from "./board";
import { chooseMove, type Difficulty } from "./bot";
import {
  applyMove,
  applyRoll,
  COLORS,
  legalMoves,
  newGame,
  rollDice,
  tokensOf,
  HOME_PROGRESS,
  type Color,
  type LudoState,
} from "./rules";

const SETTINGS_KEY = "settings";
const BOT_THINK_MS = 620;

type Settings = { playerCount: 2 | 3 | 4; humans: number; difficulty: Difficulty };

const DEFAULT_SETTINGS: Settings = { playerCount: 4, humans: 1, difficulty: "normal" };

const COLOR_VAR: Record<Color, string> = {
  red: "#e0413f",
  green: "#1f9d55",
  yellow: "#d99500",
  blue: "#2f6fd0",
};

export function createGame(): GameModule {
  let ctx: GameContext | null = null;
  let root: HTMLElement | null = null;
  let styleEl: HTMLStyleElement | null = null;
  let boardEl: HTMLDivElement | null = null;
  let statusEl: HTMLParagraphElement | null = null;
  let diceEl: HTMLButtonElement | null = null;
  let setupEl: HTMLDivElement | null = null;

  let settings: Settings = DEFAULT_SETTINGS;
  let state: LudoState = newGame();
  let rng = createRng(1);
  let running = false;
  let botTimer: ReturnType<typeof setTimeout> | null = null;
  const tokenEls = new Map<string, HTMLButtonElement>();

  const humanColors = () => state.players.slice(0, settings.humans);
  const isHumanTurn = () => humanColors().includes(state.turn);

  function clearBotTimer() {
    if (botTimer) clearTimeout(botTimer);
    botTimer = null;
  }

  function statusText(): string {
    if (state.phase === "over") {
      const winner = state.winners[0];
      return winner ? `${label(winner)} wins` : "Game over";
    }
    const who = isHumanTurn() ? label(state.turn) : `${label(state.turn)} (bot)`;
    if (state.phase === "roll") return `${who} to roll`;
    return `${who}: pick a token`;
  }

  function label(color: Color): string {
    return color[0]!.toUpperCase() + color.slice(1);
  }

  function render() {
    if (!boardEl || !statusEl || !diceEl) return;

    statusEl.textContent = statusText();
    statusEl.style.color = COLOR_VAR[state.turn];

    diceEl.textContent = state.dice === null ? "Roll" : String(state.dice);
    diceEl.disabled = !(running && state.phase === "roll" && isHumanTurn());
    diceEl.setAttribute(
      "aria-label",
      state.dice === null ? "Roll the dice" : `Rolled ${state.dice}`,
    );

    const movable = new Set(
      state.phase === "move" && isHumanTurn() ? legalMoves(state).map((t) => t.id) : [],
    );

    // Tokens stacked on one cell are fanned so each stays tappable.
    const occupancy = new Map<string, number>();

    for (const color of state.players) {
      tokensOf(state, color).forEach((token, index) => {
        const el = tokenEls.get(token.id);
        if (!el) return;
        const cell = cellFor(color, token.progress, index);
        const key = `${cell.row},${cell.col}`;
        const stack = occupancy.get(key) ?? 0;
        occupancy.set(key, stack + 1);

        el.style.setProperty("--r", String(cell.row));
        el.style.setProperty("--c", String(cell.col));
        el.style.setProperty("--stack", String(stack));
        el.classList.toggle("is-movable", movable.has(token.id));
        el.classList.toggle("is-home", token.progress === HOME_PROGRESS);
        el.disabled = !movable.has(token.id);
        el.setAttribute(
          "aria-label",
          `${label(color)} token ${index + 1}, ${describe(token.progress)}`,
        );
      });
    }
  }

  function describe(progress: number): string {
    if (progress < 0) return "in the yard";
    if (progress === HOME_PROGRESS) return "home";
    if (progress > 51) return "in the home column";
    return `${progress} steps out`;
  }

  function playEvents(events: ReturnType<typeof applyMove>["events"]) {
    for (const event of events) {
      if (event.type === "captured") {
        ctx?.audio.play("lose");
        ctx?.haptics.error();
      } else if (event.type === "home" || event.type === "won") {
        ctx?.audio.play("win");
        ctx?.haptics.success();
      }
    }
  }

  function finishIfOver() {
    if (state.phase !== "over") return false;
    running = false;
    const winner = state.winners[0];
    const humanWon = winner !== undefined && humanColors().includes(winner);
    ctx?.gameOver({
      score: 0,
      reason: humanWon ? "finished" : "lost",
      detail: {
        winner: winner ?? "none",
        players: state.players.length,
        difficulty: settings.difficulty,
      },
    });
    return true;
  }

  function scheduleBot() {
    clearBotTimer();
    if (!running || state.phase === "over" || isHumanTurn()) return;
    botTimer = setTimeout(() => {
      if (!running || isHumanTurn()) return;
      if (state.phase === "roll") {
        state = applyRoll(state, rollDice(rng));
        ctx?.audio.play("tap");
      } else {
        const id = chooseMove(state, settings.difficulty, rng);
        if (id) {
          const result = applyMove(state, id);
          state = result.state;
          playEvents(result.events);
        }
      }
      render();
      if (!finishIfOver()) scheduleBot();
    }, BOT_THINK_MS);
  }

  function onRoll() {
    if (!running || state.phase !== "roll" || !isHumanTurn()) return;
    state = applyRoll(state, rollDice(rng));
    ctx?.audio.play("tap");
    ctx?.haptics.tap();
    render();
    if (!finishIfOver()) scheduleBot();
  }

  function onPickToken(tokenId: string) {
    if (!running || state.phase !== "move" || !isHumanTurn()) return;
    const result = applyMove(state, tokenId);
    if (result.state === state) return;
    state = result.state;
    playEvents(result.events);
    render();
    if (!finishIfOver()) scheduleBot();
  }

  function startMatch(seed: number) {
    clearBotTimer();
    rng = createRng(seed);
    state = newGame(COLORS.slice(0, settings.playerCount));
    buildTokens();
    running = true;
    render();
    scheduleBot();
  }

  function buildTokens() {
    if (!boardEl) return;
    for (const [, el] of tokenEls) el.remove();
    tokenEls.clear();
    const doc = boardEl.ownerDocument;
    for (const color of state.players) {
      tokensOf(state, color).forEach((token) => {
        const el = doc.createElement("button");
        el.className = "ludo-token";
        el.style.background = COLOR_VAR[color];
        el.dataset.token = token.id;
        el.addEventListener("click", () => onPickToken(token.id));
        boardEl!.appendChild(el);
        tokenEls.set(token.id, el);
      });
    }
  }

  function buildBoard(doc: Document) {
    const board = doc.createElement("div");
    board.className = "ludo-board";
    board.setAttribute("role", "group");
    board.setAttribute("aria-label", "Ludo board");

    for (const color of COLORS) {
      const quad = doc.createElement("div");
      quad.className = "ludo-quadrant";
      quad.style.setProperty("--r", String(QUADRANT[color].row));
      quad.style.setProperty("--c", String(QUADRANT[color].col));
      quad.style.setProperty("--tint", COLOR_VAR[color]);
      board.appendChild(quad);
    }

    for (const cell of RING) {
      board.appendChild(makeCell(doc, cell.row, cell.col, "ludo-cell"));
    }
    for (const color of COLORS) {
      for (const cell of HOME_COLUMN[color]) {
        const el = makeCell(doc, cell.row, cell.col, "ludo-cell is-home-lane");
        el.style.setProperty("--tint", COLOR_VAR[color]);
        board.appendChild(el);
      }
    }
    for (const cell of SAFE_RING_CELLS) {
      board.appendChild(makeCell(doc, cell.row, cell.col, "ludo-cell is-safe"));
    }
    board.appendChild(makeCell(doc, 7, 7, "ludo-centre"));

    return board;
  }

  function makeCell(doc: Document, row: number, col: number, className: string) {
    const el = doc.createElement("div");
    el.className = className;
    el.style.setProperty("--r", String(row));
    el.style.setProperty("--c", String(col));
    return el;
  }

  function buildSetup(doc: Document) {
    const panel = doc.createElement("div");
    panel.className = "ludo-setup";

    const makeRow = (
      labelText: string,
      options: Array<{ text: string; value: string }>,
      current: () => string,
      onPick: (value: string) => void,
    ) => {
      const row = doc.createElement("div");
      row.className = "ludo-row";
      const heading = doc.createElement("span");
      heading.className = "ludo-row-label";
      heading.textContent = labelText;
      row.appendChild(heading);

      const group = doc.createElement("div");
      group.className = "ludo-choices";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", labelText);
      for (const option of options) {
        const button = doc.createElement("button");
        button.className = "ludo-choice";
        button.textContent = option.text;
        button.setAttribute("aria-pressed", String(current() === option.value));
        button.addEventListener("click", () => {
          onPick(option.value);
          for (const sibling of group.querySelectorAll("button")) {
            sibling.setAttribute(
              "aria-pressed",
              String(sibling.textContent === option.text),
            );
          }
        });
        group.appendChild(button);
      }
      row.appendChild(group);
      return row;
    };

    panel.appendChild(
      makeRow(
        "Players",
        [
          { text: "2", value: "2" },
          { text: "3", value: "3" },
          { text: "4", value: "4" },
        ],
        () => String(settings.playerCount),
        (value) => {
          settings.playerCount = Number(value) as Settings["playerCount"];
          settings.humans = Math.min(settings.humans, settings.playerCount);
          saveSettings();
        },
      ),
    );

    panel.appendChild(
      makeRow(
        "Humans",
        [
          { text: "1", value: "1" },
          { text: "2", value: "2" },
          { text: "3", value: "3" },
          { text: "4", value: "4" },
        ],
        () => String(settings.humans),
        (value) => {
          settings.humans = Math.min(Number(value), settings.playerCount);
          saveSettings();
        },
      ),
    );

    panel.appendChild(
      makeRow(
        "Bot skill",
        [
          { text: "Easy", value: "easy" },
          { text: "Normal", value: "normal" },
          { text: "Hard", value: "hard" },
        ],
        () => settings.difficulty,
        (value) => {
          settings.difficulty = value as Difficulty;
          saveSettings();
        },
      ),
    );

    const start = doc.createElement("button");
    start.className = "ludo-start";
    start.textContent = "Start game";
    start.addEventListener("click", () => {
      panel.hidden = true;
      startMatch(ctx?.seed ?? 1);
    });
    panel.appendChild(start);

    return panel;
  }

  function saveSettings() {
    ctx?.storage.set<Settings>(SETTINGS_KEY, settings);
  }

  return {
    init(container, context) {
      ctx = context;
      root = container;
      const doc = container.ownerDocument;

      styleEl = doc.createElement("style");
      styleEl.textContent = CSS;
      container.appendChild(styleEl);

      settings = {
        ...DEFAULT_SETTINGS,
        ...(context.storage.get<Settings>(SETTINGS_KEY) ?? {}),
      };
      settings.humans = Math.min(settings.humans, settings.playerCount);

      const wrap = doc.createElement("div");
      wrap.className = "ludo-wrap";

      statusEl = doc.createElement("p");
      statusEl.className = "ludo-status";
      statusEl.setAttribute("aria-live", "polite");

      boardEl = buildBoard(doc) as HTMLDivElement;

      diceEl = doc.createElement("button");
      diceEl.className = "ludo-dice";
      diceEl.addEventListener("click", onRoll);

      setupEl = buildSetup(doc);

      wrap.append(statusEl, boardEl, diceEl, setupEl);
      container.appendChild(wrap);

      state = newGame(COLORS.slice(0, settings.playerCount));
      buildTokens();
      running = false;
      render();
    },

    pause() {
      running = false;
      clearBotTimer();
    },

    resume() {
      if (state.phase === "over") return;
      // Only resume a match that had actually been started.
      if (setupEl?.hidden) {
        running = true;
        scheduleBot();
      }
    },

    restart(seed) {
      if (setupEl) setupEl.hidden = false;
      running = false;
      clearBotTimer();
      state = newGame(COLORS.slice(0, settings.playerCount));
      buildTokens();
      render();
      rng = createRng(seed);
    },

    destroy() {
      clearBotTimer();
      running = false;
      for (const [, el] of tokenEls) el.remove();
      tokenEls.clear();
      styleEl?.remove();
      root?.replaceChildren();
      boardEl = null;
      statusEl = null;
      diceEl = null;
      setupEl = null;
      styleEl = null;
      root = null;
      ctx = null;
    },
  };
}

const CSS = `
.ludo-wrap { display: flex; flex-direction: column; gap: 0.75rem; width: 100%; max-width: 28rem; }
.ludo-status { margin: 0; text-align: center; font-weight: 700; }
.ludo-board {
  --n: ${GRID};
  container-type: inline-size;
  position: relative; width: 100%; aspect-ratio: 1;
  background: var(--surface-sunken); border-radius: 1rem; overflow: hidden;
}
.ludo-cell, .ludo-centre, .ludo-quadrant, .ludo-token {
  --cell: calc(100cqw / var(--n));
  position: absolute;
  left: calc(var(--c) * var(--cell));
  top: calc(var(--r) * var(--cell));
}
.ludo-cell {
  width: var(--cell); height: var(--cell);
  border: 1px solid var(--line); box-sizing: border-box; background: var(--surface);
}
.ludo-cell.is-home-lane { background: color-mix(in srgb, var(--tint) 30%, var(--surface)); }
.ludo-cell.is-safe { background: color-mix(in srgb, var(--ink) 12%, var(--surface)); }
.ludo-centre {
  width: var(--cell); height: var(--cell);
  background-image: var(--gradient-candy); border-radius: 0.2rem;
}
.ludo-quadrant {
  width: calc(var(--cell) * 6); height: calc(var(--cell) * 6);
  background: color-mix(in srgb, var(--tint) 22%, var(--surface));
  border-radius: 0.5rem;
}
.ludo-token {
  width: calc(var(--cell) * 0.78); height: calc(var(--cell) * 0.78);
  margin: calc(var(--cell) * 0.11);
  transform: translate(calc(var(--stack) * var(--cell) * 0.16), calc(var(--stack) * var(--cell) * -0.16));
  border-radius: 50%; border: 2px solid rgba(255,255,255,0.85);
  padding: 0; cursor: default; z-index: 3;
  box-shadow: 0 1px 3px rgba(0,0,0,0.35);
  transition: left 180ms ease-out, top 180ms ease-out, transform 180ms ease-out;
}
.ludo-token.is-movable {
  cursor: pointer; z-index: 4;
  outline: 3px solid var(--ink); outline-offset: 1px;
  animation: ludo-bob 900ms ease-in-out infinite;
}
.ludo-token.is-home { opacity: 0.65; }
.ludo-dice {
  align-self: center; min-width: 6rem; min-height: 48px; padding: 0.5rem 1.25rem;
  border-radius: 0.85rem; border: 1px solid var(--line-strong);
  background: var(--surface); color: var(--ink); font-weight: 800; font-size: 1.1rem;
}
.ludo-dice:disabled { opacity: 0.45; }
.ludo-setup {
  display: flex; flex-direction: column; gap: 0.6rem;
  padding: 0.9rem; border: 1px solid var(--line); border-radius: 0.9rem; background: var(--surface);
}
.ludo-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
.ludo-row-label { font-size: 0.85rem; font-weight: 600; color: var(--ink-soft); }
.ludo-choices { display: flex; gap: 0.35rem; }
.ludo-choice {
  min-width: 44px; min-height: 40px; padding: 0 0.6rem; border-radius: 0.6rem;
  border: 1px solid var(--line); background: var(--surface); color: var(--ink-soft); font-weight: 600;
}
.ludo-choice[aria-pressed="true"] { background: var(--brand-soft); color: var(--brand-ink); border-color: var(--brand); }
.ludo-start {
  min-height: 48px; border-radius: 0.85rem; border: none; font-weight: 700;
  background-image: var(--gradient-cta); color: #fff;
}
@keyframes ludo-bob { 0%,100% { filter: brightness(1); } 50% { filter: brightness(1.25); } }
@media (prefers-reduced-motion: reduce) {
  .ludo-token { transition: none; animation: none; }
}
`;
