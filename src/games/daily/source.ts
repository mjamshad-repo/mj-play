import { isBackendConfigured, todayKey } from "@/lib/data";
import { evaluateGuess, isSolved, type Tile } from "./scoring";
import { isAcceptedWord, offlineAnswerFor } from "./words";

export type GradedGuess = {
  guess: string;
  tiles: Tile[];
  solved: boolean;
};

export type DailyPuzzle = {
  puzzleDate: string;
  /** Present only once the round is over; used for the "the word was…" line. */
  answer: string | null;
};

/**
 * Where the daily word comes from and who grades a guess.
 *
 * Online, the answer never reaches the client: guesses are posted to an edge
 * function which returns only the tile pattern. Offline, the word is derived
 * from the date on-device, which is weaker but keeps the game playable with no
 * connection — the honest trade for an install-free product.
 */
export interface DailySource {
  readonly gradedRemotely: boolean;
  getPuzzle(puzzleDate: string): Promise<DailyPuzzle>;
  grade(puzzleDate: string, guess: string): Promise<GradedGuess>;
  reveal(puzzleDate: string): Promise<string | null>;
}

export function createOfflineSource(): DailySource {
  return {
    gradedRemotely: false,
    async getPuzzle(puzzleDate) {
      return { puzzleDate, answer: null };
    },
    async grade(puzzleDate, guess) {
      const answer = offlineAnswerFor(puzzleDate);
      return {
        guess: guess.toLowerCase(),
        tiles: evaluateGuess(answer, guess),
        solved: isSolved(guess, answer),
      };
    },
    async reveal(puzzleDate) {
      return offlineAnswerFor(puzzleDate);
    },
  };
}

const FUNCTIONS_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/daily-word`
  : null;

export function createRemoteSource(base: string): DailySource {
  async function post(body: Record<string, string>) {
    const response = await fetch(base, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`daily-word ${response.status}`);
    return response.json();
  }

  return {
    gradedRemotely: true,
    async getPuzzle(puzzleDate) {
      return { puzzleDate, answer: null };
    },
    async grade(puzzleDate, guess) {
      const data = (await post({ action: "grade", puzzleDate, guess })) as GradedGuess;
      return data;
    },
    async reveal(puzzleDate) {
      const data = (await post({ action: "reveal", puzzleDate })) as { answer: string };
      return data.answer ?? null;
    },
  };
}

let cached: DailySource | null = null;

export function getDailySource(): DailySource {
  if (cached) return cached;
  cached =
    isBackendConfigured() && FUNCTIONS_BASE
      ? createRemoteSource(FUNCTIONS_BASE)
      : createOfflineSource();
  return cached;
}

export { isAcceptedWord, todayKey };
