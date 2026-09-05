"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { getDataAdapter, todayKey, type Streak } from "@/lib/data";
import {
  MAX_GUESSES,
  WORD_LENGTH,
  shareTextFromTiles,
  type Tile,
} from "@/games/daily/scoring";
import { getDailySource, isAcceptedWord } from "@/games/daily/source";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

type Played = { guess: string; tiles: Tile[] };

const TILE_CLASS: Record<Tile, string> = {
  correct: "bg-success text-white border-success",
  present: "bg-warn text-white border-warn",
  absent: "bg-ink-faint/70 text-white border-ink-faint/70",
};

export function DailyClient() {
  const puzzleDate = useMemo(() => todayKey(), []);
  const source = useMemo(() => getDailySource(), []);
  const toast = useToast();

  const [played, setPlayed] = useState<Played[]>([]);
  const [draft, setDraft] = useState("");
  /**
   * The keydown handler is registered on window, and re-registering it on every
   * keystroke leaves a window in which the listener still holds a submit closed
   * over an older draft. A fast typist (or a paste) then submits a partial word.
   * Reading the draft from a ref removes that race entirely.
   */
  const draftRef = useRef("");
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [answer, setAnswer] = useState<string | null>(null);
  const [streak, setStreak] = useState<Streak | null>(null);
  const [countdown, setCountdown] = useState("");
  const [ready, setReady] = useState(false);

  // Restore a round already played today rather than letting the player replay
  // the same word — that is the whole point of a daily.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const adapter = await getDataAdapter();
      const [existing, currentStreak] = await Promise.all([
        adapter.getDailyResult(puzzleDate),
        adapter.getStreak(),
      ]);
      if (cancelled) return;
      setStreak(currentStreak);
      if (existing) {
        setStatus(existing.solved ? "won" : "lost");
        setAnswer(await source.reveal(puzzleDate));
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [puzzleDate, source]);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const midnight = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + 1,
      );
      const left = Math.max(0, midnight - now.getTime());
      const hours = Math.floor(left / 3_600_000);
      const minutes = Math.floor((left % 3_600_000) / 60_000);
      setCountdown(`${hours}h ${minutes}m`);
    };
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, []);

  const finish = useCallback(
    async (guesses: Played[], solved: boolean) => {
      setStatus(solved ? "won" : "lost");
      const adapter = await getDataAdapter();
      await adapter.saveDailyResult({
        puzzleDate,
        guesses: guesses.length,
        solved,
        pattern: guesses.map((g) => g.tiles.join(",")).join("|"),
      });
      setStreak(await adapter.getStreak());
      setAnswer(await source.reveal(puzzleDate));
    },
    [puzzleDate, source],
  );

  const setDraftValue = useCallback((next: string) => {
    draftRef.current = next;
    setDraft(next);
  }, []);

  const submit = useCallback(async () => {
    if (status !== "playing") return;
    const current = draftRef.current;
    if (current.length !== WORD_LENGTH) {
      toast(`Words are ${WORD_LENGTH} letters`);
      return;
    }
    if (!isAcceptedWord(current)) {
      toast("Not in the word list");
      return;
    }
    const graded = await source.grade(puzzleDate, current);
    const next = [...played, { guess: graded.guess, tiles: graded.tiles }];
    setPlayed(next);
    setDraftValue("");

    if (graded.solved) await finish(next, true);
    else if (next.length >= MAX_GUESSES) await finish(next, false);
  }, [finish, played, puzzleDate, setDraftValue, source, status, toast]);

  /**
   * Built from the tiles the player was shown, not from the answer: online the
   * client never learns the word, and the grid must not leak it either.
   */
  const share = useCallback(async () => {
    const text = shareTextFromTiles(
      puzzleDate,
      played.map((p) => p.tiles),
      status === "won",
    );
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast("Result copied", "success");
    } catch {
      // A cancelled share sheet lands here too, so say nothing.
    }
  }, [played, puzzleDate, status, toast]);

  const type = useCallback(
    (letter: string) => {
      if (status !== "playing") return;
      if (draftRef.current.length >= WORD_LENGTH) return;
      setDraftValue(draftRef.current + letter);
    },
    [setDraftValue, status],
  );

  const backspace = useCallback(
    () => setDraftValue(draftRef.current.slice(0, -1)),
    [setDraftValue],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter") void submit();
      else if (event.key === "Backspace") backspace();
      else if (/^[a-zA-Z]$/.test(event.key)) type(event.key.toLowerCase());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [backspace, submit, type]);

  const keyState = useMemo(() => {
    const state: Record<string, Tile> = {};
    const rank: Record<Tile, number> = { absent: 0, present: 1, correct: 2 };
    for (const { guess, tiles } of played) {
      guess.split("").forEach((letter, i) => {
        const tile = tiles[i]!;
        const current = state[letter];
        if (!current || rank[tile] > rank[current]) state[letter] = tile;
      });
    }
    return state;
  }, [played]);

  const rows = Array.from({ length: MAX_GUESSES }, (_, row) => {
    if (row < played.length) return played[row]!;
    if (row === played.length && status === "playing") {
      return { guess: draft.padEnd(WORD_LENGTH, " "), tiles: null };
    }
    return { guess: " ".repeat(WORD_LENGTH), tiles: null };
  });

  return (
    <div className="flex flex-col items-center gap-4 px-5">
      <div className="text-ink-soft flex w-full items-center justify-between text-sm">
        <span>
          Streak <b className="text-ink">{streak?.currentStreak ?? 0}</b>
        </span>
        <span>Next word in {countdown}</span>
      </div>

      <div className="flex flex-col gap-1.5" data-testid="daily-board">
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} className="flex gap-1.5">
            {Array.from({ length: WORD_LENGTH }, (_, i) => {
              const letter = row.guess[i]?.trim() ?? "";
              const tile = row.tiles?.[i];
              return (
                <div
                  key={i}
                  className={cn(
                    "font-display flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-lg border-2 text-2xl font-extrabold uppercase",
                    tile ? TILE_CLASS[tile] : "border-line text-ink",
                  )}
                >
                  {letter}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {status !== "playing" ? (
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="font-display text-lg font-extrabold">
            {status === "won" ? "Solved it" : "Better luck tomorrow"}
          </p>
          {answer ? (
            <p className="text-ink-soft text-sm">
              The word was <b className="text-ink uppercase">{answer}</b>
            </p>
          ) : null}
          <Button onClick={() => void share()} size="lg">
            Share result
          </Button>
        </div>
      ) : (
        <div className="flex w-full max-w-md flex-col gap-1.5">
          {ROWS.map((row, index) => (
            <div key={row} className="flex justify-center gap-1">
              {index === 2 ? (
                <KeyButton wide label="Enter" onClick={() => void submit()} />
              ) : null}
              {row.split("").map((letter) => (
                <KeyButton
                  key={letter}
                  label={letter}
                  tile={keyState[letter]}
                  onClick={() => type(letter)}
                />
              ))}
              {index === 2 ? <KeyButton wide label="⌫" onClick={backspace} /> : null}
            </div>
          ))}
        </div>
      )}

      {!ready ? <span className="sr-only">Loading today&rsquo;s puzzle</span> : null}
      {!source.gradedRemotely ? (
        <p className="text-ink-faint text-center text-xs">
          Playing offline: today&rsquo;s word is generated on this device.
        </p>
      ) : null}
    </div>
  );
}

function KeyButton({
  label,
  onClick,
  tile,
  wide = false,
}: {
  label: string;
  onClick: () => void;
  tile?: Tile;
  wide?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex h-12 items-center justify-center rounded-md text-sm font-bold uppercase transition",
        wide ? "px-3" : "min-w-8 flex-1",
        tile ? TILE_CLASS[tile] : "bg-surface-sunken text-ink",
      )}
    >
      {label}
    </button>
  );
}
