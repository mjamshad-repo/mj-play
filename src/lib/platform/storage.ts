import type { GameStorage } from "@/games/types";

const PREFIX = "mjplay";

/**
 * localStorage with the failure modes handled. Every accessor throws in private
 * mode, in browsers with site data blocked, and inside thumbnail/preview
 * contexts — so reads return null and writes are dropped rather than crashing a
 * game mid-round.
 */
export function readKey<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

export function writeKey<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or storage blocked. Nothing useful to tell the player.
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // See readKey.
  }
}

/** Namespaces a game's keys so two games can both use "state" safely. */
export function createGameStorage(gameId: string): GameStorage {
  const ns = (key: string) => `${PREFIX}.game.${gameId}.${key}`;
  return {
    get: (key) => readKey(ns(key)),
    set: (key, value) => writeKey(ns(key), value),
    remove: (key) => removeKey(ns(key)),
  };
}

export const storageKeys = {
  bestScore: (gameId: string) => `${PREFIX}.best.${gameId}`,
  muted: `${PREFIX}.muted`,
} as const;
