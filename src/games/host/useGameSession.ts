"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gameAudio } from "@/lib/platform/audio";
import { haptics } from "@/lib/platform/haptics";
import {
  createGameStorage,
  readKey,
  storageKeys,
  writeKey,
} from "@/lib/platform/storage";
import { newSeed } from "@/lib/rng";
import { getDataAdapter } from "@/lib/data";
import { track } from "@/lib/analytics";
import { reportError } from "@/lib/analytics/errors";
import { maybeShowInterstitial, recordRoundForAds } from "@/lib/monetization/ads";
import type { GameContext, GameModule, GameResult, ScoreKind } from "../types";

export type SessionStatus = "loading" | "playing" | "paused" | "over";

export type GameSession = {
  status: SessionStatus;
  score: number;
  best: number | null;
  result: GameResult | null;
  muted: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  pause: () => void;
  resume: () => void;
  restart: () => void;
  toggleMute: () => void;
  error: string | null;
};

function isBetter(kind: ScoreKind, next: number, current: number | null): boolean {
  if (current === null) return true;
  if (kind.type === "low") return next < current;
  return next > current;
}

/**
 * Owns one round: mounts the module, feeds it a context, and reacts to its
 * events. The game never touches React state directly — every crossing goes
 * through the context callbacks, which is what keeps the contract small enough
 * for six very different games to share.
 */
export function useGameSession({
  gameId,
  scoreKind,
  load,
}: {
  gameId: string;
  scoreKind: ScoreKind;
  load: () => Promise<{ createGame: () => GameModule }>;
}): GameSession {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const moduleRef = useRef<GameModule | null>(null);
  const startedAtRef = useRef(0);
  const pausedTotalRef = useRef(0);
  const pausedAtRef = useRef(0);
  const statusRef = useRef<SessionStatus>("loading");

  const [status, setStatusState] = useState<SessionStatus>("loading");
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setStatus = useCallback((next: SessionStatus) => {
    statusRef.current = next;
    setStatusState(next);
  }, []);

  useEffect(() => {
    setBest(readKey<number>(storageKeys.bestScore(gameId)));
    setMuted(gameAudio.muted);
  }, [gameId]);

  const storage = useMemo(() => createGameStorage(gameId), [gameId]);

  // Held in a ref so the context handed to the game never goes stale, and so
  // mounting does not depend on identity of a callback that changes each render.
  const onGameOver = useRef<(r: Omit<GameResult, "durationMs">) => void>(() => {});
  onGameOver.current = (partial) => {
    if (statusRef.current === "over") return;
    const durationMs = Math.max(
      0,
      Date.now() - startedAtRef.current - pausedTotalRef.current,
    );
    const full: GameResult = { ...partial, durationMs };
    setResult(full);
    track({
      name: "game_end",
      props: { gameId, score: full.score, durationMs },
    });
    setStatus("over");
    setBest((current) => {
      if (scoreKind.type !== "none" && isBetter(scoreKind, full.score, current)) {
        writeKey(storageKeys.bestScore(gameId), full.score);
        return full.score;
      }
      return current;
    });

    // Counted before any ad is considered, and never shown mid-round: the
    // policy check runs only once the game-over card is already up.
    recordRoundForAds();
    void maybeShowInterstitial({ gameInProgress: false });

    // Fire-and-forget: persistence must never block the player from seeing
    // their result or starting another round.
    void (async () => {
      try {
        const adapter = await getDataAdapter();
        await adapter.recordPlay(gameId, { won: partial.reason === "finished" });
        if (scoreKind.type !== "none") {
          await adapter.submitScore({
            gameId,
            score: full.score,
            durationMs: full.durationMs,
            replay: full.detail,
          });
        }
      } catch {
        // Offline or rejected. The local best is already recorded, so the
        // player loses nothing they can see.
      }
    })();
    if (partial.reason === "finished") haptics.success();
    else if (partial.reason === "lost") haptics.error();
  };

  useEffect(() => {
    let disposed = false;
    let instance: GameModule | null = null;

    (async () => {
      try {
        const mod = await load();
        const container = containerRef.current;
        // StrictMode unmounts and remounts; bail out if that already happened.
        if (disposed || !container) return;

        instance = mod.createGame();
        moduleRef.current = instance;

        const ctx: GameContext = {
          setScore: (next) => setScore(next),
          gameOver: (r) => onGameOver.current(r),
          haptics,
          audio: gameAudio,
          storage,
          seed: newSeed(),
          reducedMotion:
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        };

        await instance.init(container, ctx);
        if (disposed) {
          instance.destroy();
          return;
        }
        startedAtRef.current = Date.now();
        pausedTotalRef.current = 0;
        setStatus("playing");
        track({ name: "game_start", props: { gameId } });
      } catch (cause) {
        reportError(cause, { gameId });
        if (!disposed) setError("This game could not be loaded.");
      }
    })();

    return () => {
      disposed = true;
      instance?.destroy();
      moduleRef.current = null;
    };
  }, [gameId, load, storage, setStatus]);

  const pause = useCallback(() => {
    if (statusRef.current !== "playing") return;
    pausedAtRef.current = Date.now();
    moduleRef.current?.pause();
    setStatus("paused");
  }, [setStatus]);

  const resume = useCallback(() => {
    if (statusRef.current !== "paused") return;
    pausedTotalRef.current += Date.now() - pausedAtRef.current;
    moduleRef.current?.resume();
    setStatus("playing");
  }, [setStatus]);

  const restart = useCallback(() => {
    setScore(0);
    setResult(null);
    startedAtRef.current = Date.now();
    pausedTotalRef.current = 0;
    moduleRef.current?.restart(newSeed());
    setStatus("playing");
  }, [setStatus]);

  const toggleMute = useCallback(() => {
    const next = !gameAudio.muted;
    gameAudio.setMuted(next);
    setMuted(next);
  }, []);

  // Backgrounding the tab or the app must pause, never keep a loop running or
  // let a timed game bleed score while it is not on screen.
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") pause();
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", pause);
    window.addEventListener("blur", pause);

    // Android does not reliably fire visibilitychange in a WebView when the app
    // is backgrounded, so the native app-state event is wired up as well.
    let removeNative = () => {};
    void (async () => {
      const { onAppStateChange } = await import("@/lib/platform/native");
      removeNative = await onAppStateChange((active) => {
        if (!active) pause();
      });
    })();

    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("blur", pause);
      removeNative();
    };
  }, [pause]);

  return {
    status,
    score,
    best,
    result,
    muted,
    containerRef,
    pause,
    resume,
    restart,
    toggleMute,
    error,
  };
}
