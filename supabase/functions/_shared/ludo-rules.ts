// GENERATED FILE — do not edit.
// Copied from src/games/ludo/rules.ts by scripts/sync-edge-shared.mjs.
// Run `npm run sync:edge` after changing the source.

/**
 * Ludo rules. Pure, serialisable, and completely free of rendering — CR-12's
 * online mode replays these same functions server-side to validate a turn, so
 * nothing here may touch the DOM, the clock, or Math.random.
 *
 * Board model
 * -----------
 * Each token's position is a single number, its `progress`, measured from that
 * player's own entry square:
 *
 *   -1        in the yard, needs a six to enter
 *   0 … 51    on the shared 52-cell ring
 *   52 … 56   in that player's private home column
 *   57        home
 *
 * The absolute ring cell is (entry + progress) % 52, which is what makes two
 * players' paths overlap for captures while their home columns stay private.
 */

export const RING_SIZE = 52;
export const HOME_PROGRESS = 57;
export const YARD = -1;
export const TOKENS_PER_PLAYER = 4;
export const MAX_CONSECUTIVE_SIXES = 3;

export type Color = "red" | "green" | "yellow" | "blue";

export const COLORS: Color[] = ["red", "green", "yellow", "blue"];

/** Where each colour joins the ring. */
export const ENTRY: Record<Color, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/**
 * Cells where a token cannot be captured: the four entry squares and the four
 * star squares between them.
 */
export const SAFE_CELLS = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export type Token = {
  id: string;
  color: Color;
  progress: number;
};

export type Phase = "roll" | "move" | "over";

export type LudoState = {
  players: Color[];
  tokens: Token[];
  turn: Color;
  /** Null until the current player has rolled. */
  dice: number | null;
  consecutiveSixes: number;
  /** Finishing order. */
  winners: Color[];
  phase: Phase;
};

export function ringCell(token: Token): number | null {
  if (token.progress < 0 || token.progress > 51) return null;
  return (ENTRY[token.color] + token.progress) % RING_SIZE;
}

export function newGame(players: Color[] = COLORS): LudoState {
  if (players.length < 2) throw new Error("Ludo needs at least two players");
  const tokens: Token[] = [];
  for (const color of players) {
    for (let i = 0; i < TOKENS_PER_PLAYER; i++) {
      tokens.push({ id: `${color}-${i}`, color, progress: YARD });
    }
  }
  return {
    players,
    tokens,
    turn: players[0]!,
    dice: null,
    consecutiveSixes: 0,
    winners: [],
    phase: "roll",
  };
}

export function rollDice(rng: () => number): number {
  return 1 + Math.floor(rng() * 6);
}

/** True when every one of a colour's tokens is home. */
export function hasFinished(state: LudoState, color: Color): boolean {
  return state.tokens
    .filter((t) => t.color === color)
    .every((t) => t.progress === HOME_PROGRESS);
}

function activePlayers(state: LudoState): Color[] {
  return state.players.filter((c) => !state.winners.includes(c));
}

export function nextPlayer(state: LudoState, from: Color): Color {
  const active = activePlayers(state);
  if (active.length === 0) return from;
  const index = state.players.indexOf(from);
  for (let step = 1; step <= state.players.length; step++) {
    const candidate = state.players[(index + step) % state.players.length]!;
    if (active.includes(candidate)) return candidate;
  }
  return from;
}

/** Applies a roll, moving to the move phase or straight past a dead turn. */
export function applyRoll(state: LudoState, dice: number): LudoState {
  if (state.phase !== "roll") return state;

  const sixes = dice === 6 ? state.consecutiveSixes + 1 : 0;

  // Three sixes in a row forfeits the turn — otherwise a lucky streak could
  // never end and one player would hold the board indefinitely.
  if (sixes >= MAX_CONSECUTIVE_SIXES) {
    return {
      ...state,
      dice: null,
      consecutiveSixes: 0,
      turn: nextPlayer(state, state.turn),
      phase: "roll",
    };
  }

  const rolled: LudoState = { ...state, dice, consecutiveSixes: sixes, phase: "move" };
  if (legalMoves(rolled).length > 0) return rolled;

  // Nothing playable. A six still earns another roll rather than a wasted turn.
  return {
    ...rolled,
    dice: null,
    phase: "roll",
    turn: dice === 6 ? state.turn : nextPlayer(state, state.turn),
    consecutiveSixes: dice === 6 ? sixes : 0,
  };
}

export function canMoveToken(state: LudoState, token: Token, dice: number): boolean {
  if (token.color !== state.turn) return false;
  if (token.progress === HOME_PROGRESS) return false;
  if (token.progress === YARD) return dice === 6;
  // Overshooting home is not allowed; the roll must land exactly.
  return token.progress + dice <= HOME_PROGRESS;
}

export function legalMoves(state: LudoState): Token[] {
  if (state.phase !== "move" || state.dice === null) return [];
  const dice = state.dice;
  return state.tokens.filter((t) => canMoveToken(state, t, dice));
}

export type MoveEvent =
  | { type: "entered"; token: string }
  | { type: "moved"; token: string; from: number; to: number }
  | { type: "captured"; token: string; by: string }
  | { type: "home"; token: string }
  | { type: "won"; color: Color };

export type MoveResult = {
  state: LudoState;
  events: MoveEvent[];
};

export function applyMove(state: LudoState, tokenId: string): MoveResult {
  const dice = state.dice;
  if (state.phase !== "move" || dice === null) return { state, events: [] };

  const token = state.tokens.find((t) => t.id === tokenId);
  if (!token || !canMoveToken(state, token, dice)) return { state, events: [] };

  const events: MoveEvent[] = [];
  const from = token.progress;
  const to = from === YARD ? 0 : from + dice;

  let tokens = state.tokens.map((t) => (t.id === tokenId ? { ...t, progress: to } : t));
  events.push(
    from === YARD
      ? { type: "entered", token: tokenId }
      : { type: "moved", token: tokenId, from, to },
  );

  const moved = tokens.find((t) => t.id === tokenId)!;
  const landing = ringCell(moved);

  // Captures only happen on the shared ring, and never on a safe cell.
  if (landing !== null && !SAFE_CELLS.has(landing)) {
    tokens = tokens.map((other) => {
      if (other.color === moved.color) return other;
      if (ringCell(other) !== landing) return other;
      events.push({ type: "captured", token: other.id, by: tokenId });
      return { ...other, progress: YARD };
    });
  }

  if (to === HOME_PROGRESS) events.push({ type: "home", token: tokenId });

  let winners = state.winners;
  const afterMove: LudoState = { ...state, tokens };
  if (hasFinished(afterMove, moved.color) && !winners.includes(moved.color)) {
    winners = [...winners, moved.color];
    events.push({ type: "won", color: moved.color });
  }

  const captured = events.some((e) => e.type === "captured");
  const reachedHome = to === HOME_PROGRESS;
  // A six, a capture, or getting a token home all earn another roll.
  const extraTurn = dice === 6 || captured || reachedHome;

  const remaining = state.players.filter((c) => !winners.includes(c));
  const over = remaining.length <= 1;

  return {
    state: {
      ...afterMove,
      winners,
      dice: null,
      phase: over ? "over" : "roll",
      consecutiveSixes: dice === 6 ? state.consecutiveSixes : 0,
      turn: over
        ? state.turn
        : extraTurn && !winners.includes(state.turn)
          ? state.turn
          : nextPlayer({ ...afterMove, winners }, state.turn),
    },
    events,
  };
}

/** Tokens of one colour, in board order, for rendering and for the bot. */
export function tokensOf(state: LudoState, color: Color): Token[] {
  return state.tokens.filter((t) => t.color === color);
}
