// GENERATED FILE — do not edit.
// Copied from src/games/daily/scoring.ts by scripts/sync-edge-shared.mjs.
// Run `npm run sync:edge` after changing the source.

/**
 * Guess evaluation for the daily word puzzle.
 *
 * The whole difficulty here is duplicate letters. A naive per-letter pass marks
 * every occurrence of a letter present, so guessing SPEED against ERASE would
 * light up both Es as present when the answer only has two E slots, one of
 * which is already exact. The two-pass count below is what gets that right.
 */

export const WORD_LENGTH = 5;
export const MAX_GUESSES = 6;

export type Tile = "correct" | "present" | "absent";

export function evaluateGuess(answer: string, guess: string): Tile[] {
  const a = answer.toLowerCase();
  const g = guess.toLowerCase();
  const tiles: Tile[] = Array.from({ length: g.length }, () => "absent");

  // Pass one: exact positions, and remove those letters from the pool.
  const remaining = new Map<string, number>();
  for (let i = 0; i < a.length; i++) {
    const answerLetter = a[i]!;
    if (g[i] === answerLetter) {
      tiles[i] = "correct";
    } else {
      remaining.set(answerLetter, (remaining.get(answerLetter) ?? 0) + 1);
    }
  }

  // Pass two: present letters, only while the pool still has that letter.
  for (let i = 0; i < g.length; i++) {
    if (tiles[i] === "correct") continue;
    const letter = g[i]!;
    const left = remaining.get(letter) ?? 0;
    if (left > 0) {
      tiles[i] = "present";
      remaining.set(letter, left - 1);
    }
  }

  return tiles;
}

/** Best state seen for each letter, for colouring the on-screen keyboard. */
export function keyboardState(guesses: string[], answer: string): Record<string, Tile> {
  const rank: Record<Tile, number> = { absent: 0, present: 1, correct: 2 };
  const state: Record<string, Tile> = {};

  for (const guess of guesses) {
    const tiles = evaluateGuess(answer, guess);
    guess
      .toLowerCase()
      .split("")
      .forEach((letter, index) => {
        const tile = tiles[index]!;
        const current = state[letter];
        // A letter that was ever correct must never fall back to present.
        if (!current || rank[tile] > rank[current]) state[letter] = tile;
      });
  }

  return state;
}

const EMOJI: Record<Tile, string> = {
  correct: "🟩",
  present: "🟨",
  absent: "⬜",
};

/** The shareable grid. Deliberately reveals the shape and never the word. */
export function sharePattern(guesses: string[], answer: string): string {
  return patternFromTiles(guesses.map((guess) => evaluateGuess(answer, guess)));
}

/**
 * Same grid, built from tiles the player has already been shown. The online
 * mode never learns the answer, so this is the form the UI actually uses.
 */
export function patternFromTiles(rows: Tile[][]): string {
  return rows.map((tiles) => tiles.map((tile) => EMOJI[tile]).join("")).join("\n");
}

export function shareTextFromTiles(
  puzzleDate: string,
  rows: Tile[][],
  solved: boolean,
): string {
  const count = solved ? String(rows.length) : "X";
  return `MJPlayNow ${puzzleDate} ${count}/${MAX_GUESSES}\n\n${patternFromTiles(rows)}`;
}

export function shareText(
  puzzleDate: string,
  guesses: string[],
  answer: string,
  solved: boolean,
): string {
  const count = solved ? String(guesses.length) : "X";
  return `MJPlayNow ${puzzleDate} ${count}/${MAX_GUESSES}\n\n${sharePattern(guesses, answer)}`;
}

export function isSolved(guess: string, answer: string): boolean {
  return guess.toLowerCase() === answer.toLowerCase();
}
