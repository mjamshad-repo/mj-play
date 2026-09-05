"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { cn } from "@/lib/cn";
import { getGame, type GameEntry } from "../registry";
import { useGameSession } from "./useGameSession";
import { getDataAdapter } from "@/lib/data";
import {
  buildChallengeUrl,
  challengeText,
  parseChallenge,
  shareOrCopy,
  type Challenge,
} from "@/lib/share/links";
import { useToast } from "@/components/ui/Toast";

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="text-ink-soft hover:bg-surface-sunken hover:text-ink flex h-11 w-11 items-center justify-center rounded-full transition"
    >
      {children}
    </button>
  );
}

/**
 * The shared chrome around every game: score readout, pause, mute, restart, and
 * the game-over card. A game supplies only its own canvas or DOM, which is what
 * lets 2048 and Ludo share this screen without either knowing about the other.
 */
export function GameHost({ gameId }: { gameId: string }) {
  // Resolved client-side rather than passed in: a GameEntry carries its
  // dynamic-import function, and functions cannot cross the server/client
  // boundary. Only the id is serialisable.
  const game = getGame(gameId);
  if (!game) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="font-display text-xl font-bold">Game not found</h1>
        <Link href="/games" className={buttonClasses({ variant: "secondary" })}>
          Back to games
        </Link>
      </div>
    );
  }
  return <GameScreen game={game} />;
}

function GameScreen({ game }: { game: GameEntry }) {
  const load = useCallback(() => game.load(), [game]);
  const session = useGameSession({
    gameId: game.id,
    scoreKind: game.score,
    load,
  });
  const params = useSearchParams();
  const toast = useToast();
  const [challenge, setChallenge] = useState<Challenge | null>(null);

  useEffect(() => {
    setChallenge(parseChallenge(game.id, new URLSearchParams(params.toString())));
  }, [game.id, params]);

  const shareScore = useCallback(async () => {
    const adapter = await getDataAdapter();
    const profile = await adapter.getProfile();
    const payload: Challenge = {
      gameId: game.id,
      score: session.result?.score ?? 0,
      from: profile.displayName,
    };
    const url = buildChallengeUrl(window.location.origin, payload);
    const outcome = await shareOrCopy(challengeText(payload, url), url);
    if (outcome === "copied") toast("Challenge link copied", "success");
  }, [game.id, session.result, toast]);

  const showScore = game.score.type !== "none";
  const unit = game.score.type !== "none" ? (game.score.unit ?? "") : "";

  return (
    <div className="no-select flex min-h-dvh flex-col">
      <header className="flex items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link
          href="/games"
          aria-label="Back to games"
          className="text-ink-soft hover:bg-surface-sunken hover:text-ink flex h-11 w-11 items-center justify-center rounded-full transition"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>

        <div className="flex min-w-0 flex-1 flex-col items-center">
          <span className="text-ink-faint truncate text-[0.7rem] font-semibold uppercase tracking-wider">
            {game.title}
          </span>
          {showScore ? (
            <span
              className="font-display text-lg font-extrabold tabular-nums"
              aria-live="polite"
              data-testid="hud-score"
            >
              {session.score.toLocaleString()}
              {unit ? <span className="text-ink-faint text-xs"> {unit}</span> : null}
            </span>
          ) : null}
        </div>

        <IconButton
          label={session.muted ? "Unmute" : "Mute"}
          onClick={session.toggleMute}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M11 5 6 9H3v6h3l5 4z" />
            {session.muted ? (
              <path d="M22 9l-6 6M16 9l6 6" />
            ) : (
              <path d="M16.5 8.5a5 5 0 0 1 0 7" />
            )}
          </svg>
        </IconButton>
        <IconButton
          label={session.status === "paused" ? "Resume" : "Pause"}
          onClick={session.status === "paused" ? session.resume : session.pause}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {session.status === "paused" ? (
              <path d="M7 4l12 8-12 8z" />
            ) : (
              <path d="M9 4v16M15 4v16" />
            )}
          </svg>
        </IconButton>
      </header>

      <main className="relative flex flex-1 items-center justify-center p-3">
        <div ref={session.containerRef} className="flex w-full max-w-lg justify-center" />

        {challenge && session.status !== "over" ? (
          <p className="bg-brand-soft text-brand-ink absolute inset-x-3 top-0 rounded-lg px-3 py-2 text-center text-sm font-semibold">
            {challenge.from} scored {challenge.score.toLocaleString()}. Beat it.
          </p>
        ) : null}

        {session.status === "loading" && !session.error ? (
          <Overlay>
            <p className="text-ink-soft text-sm">Loading {game.title}…</p>
          </Overlay>
        ) : null}

        {session.error ? (
          <Overlay>
            <h2 className="font-display text-xl font-bold">Could not load</h2>
            <p className="text-ink-soft text-sm">{session.error}</p>
            <Link href="/games" className={buttonClasses({ variant: "secondary" })}>
              Back to games
            </Link>
          </Overlay>
        ) : null}

        {session.status === "paused" ? (
          <Overlay>
            <h2 className="font-display text-xl font-bold">Paused</h2>
            <Button onClick={session.resume} size="lg">
              Resume
            </Button>
            <Button variant="ghost" onClick={session.restart}>
              Restart
            </Button>
          </Overlay>
        ) : null}

        {session.status === "over" && session.result ? (
          <Overlay>
            <h2 className="font-display text-2xl font-extrabold">
              {session.result.reason === "finished" ? "Nice one" : "Game over"}
            </h2>
            {showScore ? (
              <div className="flex items-center gap-6">
                <Stat label="Score" value={session.result.score} />
                <Stat label="Best" value={session.best ?? session.result.score} />
              </div>
            ) : null}
            {challenge ? (
              <p className="text-ink-soft text-sm">
                {session.result.score > challenge.score
                  ? `You beat ${challenge.from}.`
                  : `${challenge.from} still leads with ${challenge.score.toLocaleString()}.`}
              </p>
            ) : null}
            <Button size="lg" onClick={session.restart} data-testid="play-again">
              Play again
            </Button>
            {showScore ? (
              <Button
                variant="secondary"
                onClick={() => void shareScore()}
                data-testid="share-score"
              >
                Challenge a friend
              </Button>
            ) : null}
            <Link href="/games" className={buttonClasses({ variant: "ghost" })}>
              Back to games
            </Link>
          </Overlay>
        ) : null}
      </main>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "bg-ground/80 absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-6 text-center backdrop-blur-sm",
      )}
    >
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col">
      <span className="text-ink-faint text-xs font-semibold uppercase tracking-wider">
        {label}
      </span>
      <span className="font-display text-2xl font-extrabold tabular-nums">
        {value.toLocaleString()}
      </span>
    </div>
  );
}
