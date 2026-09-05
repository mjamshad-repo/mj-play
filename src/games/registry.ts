import type { GameMeta, GameModule } from "./types";

/**
 * The catalogue. Metadata is static and cheap so Home and Games can render the
 * grid without loading a single game; the implementation sits behind a dynamic
 * import so each game is its own chunk and only the one being played downloads.
 */
export type GameEntry = GameMeta & {
  load: () => Promise<{ createGame: () => GameModule }>;
};

/**
 * Empty until CR-07 lands the first game. Note that the /play/[gameId] route
 * cannot be added before then: `output: export` rejects a dynamic segment whose
 * generateStaticParams() returns an empty array, treating it as missing.
 */
export const GAMES: GameEntry[] = [];

export function getGame(id: string): GameEntry | undefined {
  return GAMES.find((g) => g.id === id);
}

export function gamesByCategory(category: GameMeta["category"]): GameEntry[] {
  return GAMES.filter((g) => g.category === category);
}
