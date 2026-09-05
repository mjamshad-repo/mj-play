import { GAMES } from "./registry";
import type { GameCategory } from "./types";

/**
 * The serialisable view of the catalogue. Server components hand this to client
 * components — a GameEntry carries its dynamic-import function and cannot cross
 * that boundary.
 */
export type GameCard = {
  id: string;
  title: string;
  tagline: string;
  category: GameCategory;
  typicalSeconds: number;
  ranked: boolean;
};

export function toCard(id: string): GameCard | null {
  const game = GAMES.find((g) => g.id === id);
  if (!game) return null;
  return {
    id: game.id,
    title: game.title,
    tagline: game.tagline,
    category: game.category,
    typicalSeconds: game.typicalSeconds,
    ranked: game.score.type !== "none",
  };
}

export function allCards(): GameCard[] {
  return GAMES.map((g) => toCard(g.id)!).filter(Boolean);
}

export const CATEGORY_LABEL: Record<GameCategory, string> = {
  puzzle: "Puzzle",
  arcade: "Arcade",
  board: "Board",
};

export const CATEGORY_BLURB: Record<GameCategory, string> = {
  puzzle: "Think it through",
  arcade: "Fast runs, high scores",
  board: "Play with friends",
};

/** Games short enough to finish in a spare minute. */
export function quickPlay(cards: GameCard[], maxSeconds = 300): GameCard[] {
  return cards.filter((c) => c.typicalSeconds <= maxSeconds);
}

export function byCategory(cards: GameCard[], category: GameCategory): GameCard[] {
  return cards.filter((c) => c.category === category);
}

/**
 * Release notes. Hand-maintained: an automatic "newest first" list from the
 * catalogue would say nothing about what actually changed.
 */
export const WHATS_NEW: Array<{ date: string; title: string; body: string }> = [
  {
    date: "2026-09-06",
    title: "Ludo arrives",
    body: "Two to four players, any mix of humans and bots, three difficulty levels.",
  },
  {
    date: "2026-09-06",
    title: "Daily word puzzle",
    body: "One word a day, the same for everyone, with streaks and a shareable grid.",
  },
  {
    date: "2026-09-06",
    title: "Leaderboards",
    body: "Global and friends boards for 2048, Snake and Flappy.",
  },
];
