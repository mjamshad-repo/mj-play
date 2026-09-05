/**
 * CR-05 — the contract every game implements.
 *
 * Games are modules, not iframes: they share the host's HUD, audio, haptics and
 * persistence, and they code-split behind a dynamic import. A game never talks
 * to the network or to storage keys outside its own namespace — it emits events
 * and the host decides what to persist or submit.
 */

export type GameCategory = "puzzle" | "arcade" | "board";

/** How a game's score is ranked. Not every game has one. */
export type ScoreKind =
  | { type: "high"; unit?: string } // bigger is better — 2048, Snake
  | { type: "low"; unit?: string } // smaller is better — guesses, time
  | { type: "none" }; // Ludo: you win or you don't

export type GameMeta = {
  id: string;
  title: string;
  tagline: string;
  category: GameCategory;
  score: ScoreKind;
  /** Rough seconds for one round; drives the "quick play" grouping on Home. */
  typicalSeconds: number;
  /** Marks a game as playable offline once its chunk is cached. */
  offline: boolean;
};

export type GameOverReason = "finished" | "lost" | "quit";

export type GameResult = {
  score: number;
  reason: GameOverReason;
  /** Milliseconds of actual play, excluding paused time. */
  durationMs: number;
  /** Free-form, game-specific detail for share cards and score validation. */
  detail?: Record<string, number | string | boolean>;
};

export type Haptics = {
  tap(): void;
  success(): void;
  error(): void;
};

export type GameAudio = {
  play(name: string): void;
  get muted(): boolean;
  setMuted(muted: boolean): void;
};

/** Namespaced, synchronous key/value storage scoped to a single game. */
export type GameStorage = {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
};

export type GameContext = {
  /** Live score for the HUD. Cheap to call every frame. */
  setScore(score: number): void;
  /** Ends the round. The host persists and submits; the game just reports. */
  gameOver(result: Omit<GameResult, "durationMs">): void;
  haptics: Haptics;
  audio: GameAudio;
  storage: GameStorage;
  /**
   * Deterministic per-round seed. Games must draw all randomness from this so a
   * round can be replayed for score validation (CR-06).
   */
  seed: number;
  /** True when the player has asked the OS for reduced motion. */
  reducedMotion: boolean;
};

export interface GameModule {
  /** Mount into the container. May be async to load assets. */
  init(container: HTMLElement, ctx: GameContext): void | Promise<void>;
  /** Stop timers, loops and audio. Called on backgrounding and on HUD pause. */
  pause(): void;
  resume(): void;
  /** Start a fresh round with a new seed. */
  restart(seed: number): void;
  /** Release every listener, animation frame and audio node. */
  destroy(): void;
}
