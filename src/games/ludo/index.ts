import { createRng, newSeed } from "@/lib/rng";
import type { GameContext, GameModule } from "../types";
import { createRoomClient, type RoomClient } from "./online/client";
import { generateRoomCode, isValidRoomCode, seatFor, type Room } from "./online/room";
import { createLocalTransport } from "./online/transport";
import {
  cellFor,
  GRID,
  HOME_COLUMN,
  QUADRANT,
  RING,
  SAFE_RING_CELLS,
  YARD_SLOTS,
} from "./board";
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
  let codeEl: HTMLParagraphElement | null = null;
  let onlineStartEl: HTMLButtonElement | null = null;

  let settings: Settings = DEFAULT_SETTINGS;
  let state: LudoState = newGame();
  let rng = createRng(1);
  let running = false;
  let botTimer: ReturnType<typeof setTimeout> | null = null;
  const tokenEls = new Map<string, HTMLButtonElement>();

  // Online mode. When a client is present it owns the game state and the local
  // pass-and-play path is bypassed entirely.
  let online: RoomClient | null = null;
  let onlineUnsub: (() => void) | null = null;
  let onlineTimer: ReturnType<typeof setInterval> | null = null;
  let playerId = "";
  let isHost = false;

  const humanColors = () =>
    online ? onlineColors() : state.players.slice(0, settings.humans);
  const isHumanTurn = () => humanColors().includes(state.turn);

  /** In an online game the only "human" seat is this device's own. */
  function onlineColors() {
    const room = online?.getRoom();
    const seat = room ? seatFor(room, playerId) : undefined;
    return seat ? [seat.color] : [];
  }

  function clearBotTimer() {
    if (botTimer) clearTimeout(botTimer);
    botTimer = null;
  }

  function statusText(): string {
    if (state.phase === "over") {
      const winner = state.winners[0];
      return winner ? `${label(winner)} wins` : "Game over";
    }
    const who = describeTurnHolder();
    if (state.phase === "roll") return `${who} to roll`;
    return `${who}: pick a token`;
  }

  function label(color: Color): string {
    return color[0]!.toUpperCase() + color.slice(1);
  }

  /**
   * Online, every seat that is not this device is still a person. Labelling
   * them "(bot)" the way the local game does would be simply untrue, and only
   * a seat a bot has actually taken over should say so.
   */
  function describeTurnHolder(): string {
    const name = label(state.turn);
    if (isHumanTurn()) return name;

    const room = online?.getRoom();
    if (room) {
      const seat = room.seats.find((s) => s.color === state.turn);
      if (!seat) return `${name} (bot)`;
      return seat.botControlled ? `${name} (bot)` : seat.displayName;
    }
    return `${name} (bot)`;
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
    // Online games are driven by the room's tick, not by this local loop.
    if (online) return;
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
    if (online) {
      const room = online.getRoom();
      if (!room) return;
      online.dispatch({
        type: "roll",
        playerId,
        dice: rollDice(rng),
        ply: room.ply,
        now: Date.now(),
      });
      ctx?.audio.play("tap");
      ctx?.haptics.tap();
      return;
    }
    state = applyRoll(state, rollDice(rng));
    ctx?.audio.play("tap");
    ctx?.haptics.tap();
    render();
    if (!finishIfOver()) scheduleBot();
  }

  function onPickToken(tokenId: string) {
    if (!running || state.phase !== "move" || !isHumanTurn()) return;
    if (online) {
      const room = online.getRoom();
      if (!room) return;
      online.dispatch({
        type: "move",
        playerId,
        tokenId,
        ply: room.ply,
        now: Date.now(),
      });
      return;
    }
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

      // The white yard base the four slots sit in, as on a real board. The
      // quadrant alone is a flat block of colour, which gives the tokens
      // nothing to sit in.
      const base = makeCell(
        doc,
        QUADRANT[color].row + 1,
        QUADRANT[color].col + 1,
        "ludo-yard",
      );
      base.style.setProperty("--tint", COLOR_VAR[color]);
      board.appendChild(base);

      // A visible slot behind each parked token. Without one the four tokens
      // float in an empty block of colour and it is not obvious they are
      // sitting in a yard rather than loose on the board.
      for (const slot of YARD_SLOTS[color]) {
        const well = makeCell(doc, slot.row, slot.col, "ludo-slot");
        well.style.setProperty("--tint", COLOR_VAR[color]);
        board.appendChild(well);
      }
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

    const divider = doc.createElement("p");
    divider.className = "ludo-divider";
    divider.textContent = "or play online";
    panel.appendChild(divider);

    const onlineRow = doc.createElement("div");
    onlineRow.className = "ludo-online";

    const codeInput = doc.createElement("input");
    codeInput.className = "ludo-code";
    codeInput.placeholder = "Room code";
    codeInput.maxLength = 6;
    codeInput.setAttribute("aria-label", "Room code");
    codeInput.autocapitalize = "characters";

    const joinButton = doc.createElement("button");
    joinButton.className = "ludo-choice";
    joinButton.textContent = "Join";
    joinButton.addEventListener("click", () => {
      const code = codeInput.value.trim().toUpperCase();
      if (!isValidRoomCode(code)) {
        codeInput.setAttribute("aria-invalid", "true");
        if (statusEl) statusEl.textContent = "That room code is not valid";
        return;
      }
      codeInput.removeAttribute("aria-invalid");
      panel.hidden = true;
      startOnline(code, false);
    });

    const hostButton = doc.createElement("button");
    hostButton.className = "ludo-choice";
    hostButton.textContent = "Host";
    hostButton.dataset.testid = "ludo-host";
    hostButton.addEventListener("click", () => {
      const code = generateRoomCode(rng);
      panel.hidden = true;
      startOnline(code, true);
    });

    onlineRow.append(codeInput, joinButton, hostButton);
    panel.appendChild(onlineRow);

    return panel;
  }

  function saveSettings() {
    ctx?.storage.set<Settings>(SETTINGS_KEY, settings);
  }

  /**
   * Per-tab identity, not per-device.
   *
   * localStorage is shared across tabs on one origin, so a second tab joining a
   * room looked like the host reconnecting and silently took no seat. Session
   * storage is scoped to the tab, which is what makes same-device play across
   * two tabs work. On a real network transport this would instead be the
   * signed-in profile id.
   */
  function sessionPlayerId(): string {
    const key = "mjplay.ludo.sessionPlayer";
    try {
      const existing = sessionStorage.getItem(key);
      if (existing) return existing;
      const id = `p_${newSeed().toString(36)}`;
      sessionStorage.setItem(key, id);
      return id;
    } catch {
      // Session storage blocked; a fresh id per attempt is still usable.
      return `p_${newSeed().toString(36)}`;
    }
  }

  function closeOnline() {
    if (onlineTimer) clearInterval(onlineTimer);
    onlineTimer = null;
    onlineUnsub?.();
    onlineUnsub = null;
    online?.close();
    online = null;
  }

  function applyRoom(room: Room) {
    state = room.game;
    // The board is dealt on start, so rebuild tokens when the seating changes.
    if (tokenEls.size !== room.game.tokens.length) buildTokens();
    running = room.status === "playing";
    render();

    if (codeEl && room.status === "waiting") {
      codeEl.hidden = false;
      codeEl.textContent = `Room code ${room.code} — ${room.seats.length} of 4 here`;
    } else if (codeEl) {
      codeEl.hidden = true;
    }

    // Only the host can start, and only once someone else has arrived.
    if (onlineStartEl) {
      onlineStartEl.hidden = !(
        isHost &&
        room.status === "waiting" &&
        room.seats.length >= 2
      );
    }

    if (statusEl && room.status === "waiting") {
      statusEl.textContent = isHost
        ? room.seats.length >= 2
          ? "Ready when you are"
          : "Waiting for players"
        : "Waiting for the host to start";
    }
    if (room.status === "finished") {
      running = false;
      const winner = room.game.winners[0];
      const mySeat = seatFor(room, playerId);
      ctx?.gameOver({
        score: 0,
        reason: winner && mySeat && winner === mySeat.color ? "finished" : "lost",
        detail: { winner: winner ?? "none", online: true, players: room.seats.length },
      });
    }
  }

  function startOnline(code: string, host: boolean) {
    closeOnline();
    isHost = host;
    playerId = sessionPlayerId();

    online = createRoomClient({
      transport: createLocalTransport(code),
      playerId,
      displayName: `Player ${playerId.slice(-4)}`,
      code,
      isHost: host,
    });

    onlineUnsub = online.subscribe(applyRoom);

    if (!host) {
      online.dispatch({
        type: "join",
        playerId,
        displayName: `Player ${playerId.slice(-4)}`,
        now: Date.now(),
      });
    }

    // The host drives housekeeping: heartbeats keep seats alive, and ticks let
    // a bot cover anyone who has gone quiet so the game cannot stall.
    onlineTimer = setInterval(() => {
      const now = Date.now();
      online?.dispatch({ type: "heartbeat", playerId, now });
      if (isHost) {
        online?.dispatch({ type: "tick", now, dice: 1 + Math.floor(rng() * 6) });
      }
    }, 2000);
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

      codeEl = doc.createElement("p");
      codeEl.className = "ludo-code-banner";
      codeEl.hidden = true;

      onlineStartEl = doc.createElement("button");
      // Its own class, not "ludo-start": that one belongs to the offline
      // pass-and-play button, and sharing it made selectors ambiguous.
      onlineStartEl.className = "ludo-start ludo-start-online";
      onlineStartEl.textContent = "Start match";
      onlineStartEl.dataset.testid = "ludo-online-start";
      onlineStartEl.hidden = true;
      onlineStartEl.addEventListener("click", () => {
        online?.dispatch({ type: "start", playerId, now: Date.now() });
      });

      boardEl = buildBoard(doc) as HTMLDivElement;

      diceEl = doc.createElement("button");
      diceEl.className = "ludo-dice";
      diceEl.addEventListener("click", onRoll);

      setupEl = buildSetup(doc);

      wrap.append(statusEl, codeEl, onlineStartEl, boardEl, diceEl, setupEl);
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
      if (codeEl) codeEl.hidden = true;
      if (onlineStartEl) onlineStartEl.hidden = true;
      closeOnline();
      running = false;
      clearBotTimer();
      state = newGame(COLORS.slice(0, settings.playerCount));
      buildTokens();
      render();
      rng = createRng(seed);
    },

    destroy() {
      clearBotTimer();
      closeOnline();
      running = false;
      for (const [, el] of tokenEls) el.remove();
      tokenEls.clear();
      styleEl?.remove();
      root?.replaceChildren();
      boardEl = null;
      statusEl = null;
      codeEl = null;
      onlineStartEl = null;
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
.ludo-cell, .ludo-centre, .ludo-quadrant, .ludo-token, .ludo-slot, .ludo-yard {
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
.ludo-yard {
  width: calc(var(--cell) * 4); height: calc(var(--cell) * 4);
  background: var(--surface);
  border: 2px solid color-mix(in srgb, var(--tint) 45%, var(--surface));
  border-radius: 0.4rem;
  box-sizing: border-box;
  z-index: 1;
}
.ludo-slot {
  width: var(--cell); height: var(--cell);
  border-radius: 50%;
  background: color-mix(in srgb, var(--tint) 16%, var(--surface));
  border: 2px solid color-mix(in srgb, var(--tint) 45%, var(--surface));
  box-sizing: border-box;
  z-index: 2;
}
.ludo-token { z-index: 3; }
.ludo-token {
  width: calc(var(--cell) * 0.78); height: calc(var(--cell) * 0.78);
  margin: calc(var(--cell) * 0.11);
  transform: translate(calc(var(--stack) * var(--cell) * 0.16), calc(var(--stack) * var(--cell) * -0.16));
  border-radius: 50%; border: 2px solid rgba(255,255,255,0.85);
  padding: 0; cursor: default;
  box-shadow: 0 1px 3px rgba(0,0,0,0.35);
  transition: left 180ms ease-out, top 180ms ease-out, transform 180ms ease-out;
}
.ludo-token.is-movable {
  cursor: pointer; z-index: 5;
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
.ludo-divider { margin: 0.2rem 0 0; text-align: center; font-size: 0.8rem; color: var(--ink-faint); }
.ludo-online { display: flex; gap: 0.4rem; }
.ludo-code {
  flex: 1; min-width: 0; min-height: 40px; padding: 0 0.6rem; border-radius: 0.6rem;
  border: 1px solid var(--line); background: var(--surface); color: var(--ink);
  font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em;
}
.ludo-code[aria-invalid="true"] { border-color: var(--danger); }
.ludo-code-banner {
  margin: 0; text-align: center; font-size: 0.82rem; font-weight: 600;
  color: var(--brand-ink); background: var(--brand-soft);
  padding: 0.5rem 0.75rem; border-radius: 0.6rem;
}
.ludo-start {
  min-height: 48px; border-radius: 0.85rem; border: none; font-weight: 700;
  background-image: var(--gradient-cta); color: #fff;
}
@keyframes ludo-bob { 0%,100% { filter: brightness(1); } 50% { filter: brightness(1.25); } }
@media (prefers-reduced-motion: reduce) {
  .ludo-token { transition: none; animation: none; }
}
`;
