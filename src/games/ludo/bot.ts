/**
 * The Ludo bot. Pure: it takes a state and a seeded generator and returns a
 * token id, so a bot game is as reproducible as a human one.
 */
import { randomInt } from "@/lib/rng";
import {
  applyMove,
  ENTRY,
  HOME_PROGRESS,
  legalMoves,
  RING_SIZE,
  ringCell,
  SAFE_CELLS,
  type LudoState,
  type Token,
} from "./rules";

export type Difficulty = "easy" | "normal" | "hard";

/** How far behind a token an opponent can be and still reach it next turn. */
const THREAT_RANGE = 6;

function capturesFrom(state: LudoState, tokenId: string): number {
  return applyMove(state, tokenId).events.filter((e) => e.type === "captured").length;
}

/** Opponents that could land on this cell with a single roll. */
function threatLevel(state: LudoState, cell: number | null, color: string): number {
  if (cell === null || SAFE_CELLS.has(cell)) return 0;
  let threats = 0;
  for (const token of state.tokens) {
    if (token.color === color) continue;
    const from = ringCell(token);
    if (from === null) continue;
    const gap = (cell - from + RING_SIZE) % RING_SIZE;
    if (gap >= 1 && gap <= THREAT_RANGE) threats += 1;
  }
  return threats;
}

function scoreMove(state: LudoState, token: Token): number {
  const dice = state.dice ?? 0;
  const after = applyMove(state, token.id).state;
  const moved = after.tokens.find((t) => t.id === token.id)!;
  const landing = ringCell(moved);

  let score = 0;

  // Capturing is almost always the strongest play: it costs the opponent every
  // step that token had made.
  score += capturesFrom(state, token.id) * 100;

  if (moved.progress === HOME_PROGRESS) score += 80;
  if (token.progress < 0) score += 45; // getting out of the yard
  if (landing !== null && SAFE_CELLS.has(landing)) score += 25;

  // Prefer advancing the token that is furthest along, to actually finish.
  score += moved.progress * 0.4;

  // Leaving a token where it can be taken next turn is the main way bots lose
  // their progress, so weight the risk by how far that token has come.
  score -= threatLevel(after, landing, token.color) * (12 + moved.progress * 0.25);

  // Escaping a square that is currently threatened.
  score += threatLevel(state, ringCell(token), token.color) * 8;

  if (dice === 6 && token.progress < 0) score += 10;

  return score;
}

export function chooseMove(
  state: LudoState,
  difficulty: Difficulty,
  rng: () => number,
): string | null {
  const moves = legalMoves(state);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0]!.id;

  if (difficulty === "easy") {
    return moves[randomInt(rng, 0, moves.length - 1)]!.id;
  }

  const scored = moves
    .map((token) => ({ token, score: scoreMove(state, token) }))
    .sort((a, b) => b.score - a.score);

  if (difficulty === "normal") {
    // Picks well most of the time but stays beatable: a quarter of the time it
    // takes the second-best move rather than the best.
    const slip = rng() < 0.25 && scored.length > 1 ? 1 : 0;
    return scored[slip]!.token.id;
  }

  return scored[0]!.token.id;
}

export { ENTRY };
