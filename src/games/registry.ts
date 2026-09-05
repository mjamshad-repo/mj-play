import type { GameMeta, GameModule } from "./types";

/**
 * The catalogue. Metadata is static and cheap so Home and Games can render the
 * grid without loading a single game; the implementation sits behind a dynamic
 * import so each game is its own chunk and only the one being played downloads.
 */
export type GameEntry = GameMeta & {
  load: () => Promise<{ createGame: () => GameModule }>;
};

export const GAMES: GameEntry[] = [
  {
    id: "2048",
    title: "2048",
    tagline: "Slide tiles, merge matching numbers, reach 2048.",
    category: "puzzle",
    score: { type: "high" },
    typicalSeconds: 240,
    offline: true,
    load: () => import("./g2048"),
  },
  {
    id: "snake",
    title: "Snake",
    tagline: "Eat, grow, and don't run into yourself.",
    category: "arcade",
    score: { type: "high" },
    typicalSeconds: 120,
    offline: true,
    load: () => import("./snake"),
  },
  {
    id: "flappy",
    title: "Flappy",
    tagline: "Tap to fly. Mind the gaps.",
    category: "arcade",
    score: { type: "high" },
    typicalSeconds: 60,
    offline: true,
    load: () => import("./flappy"),
  },
  {
    id: "ludo",
    title: "Ludo",
    tagline: "Roll, race, and knock your rivals home.",
    category: "board",
    score: { type: "none" },
    typicalSeconds: 900,
    offline: true,
    load: () => import("./ludo"),
  },
];

export function getGame(id: string): GameEntry | undefined {
  return GAMES.find((g) => g.id === id);
}

export function gamesByCategory(category: GameMeta["category"]): GameEntry[] {
  return GAMES.filter((g) => g.category === category);
}
