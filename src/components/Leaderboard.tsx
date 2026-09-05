"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getDataAdapter, type LeaderboardScope, type ScoreEntry } from "@/lib/data";
import { cn } from "@/lib/cn";

export function Leaderboard({
  gameId,
  scope,
  unit,
}: {
  gameId: string;
  scope: LeaderboardScope;
  unit?: string;
}) {
  const [entries, setEntries] = useState<ScoreEntry[] | null>(null);
  const [meId, setMeId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setEntries(null);
    (async () => {
      const adapter = await getDataAdapter();
      const [rows, profile] = await Promise.all([
        adapter.getLeaderboard(gameId, scope),
        adapter.getProfile(),
      ]);
      if (cancelled) return;
      setEntries(rows);
      setMeId(profile.id);
    })();
    return () => {
      cancelled = true;
    };
  }, [gameId, scope]);

  if (entries === null) {
    return (
      <div className="flex flex-col gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <p className="text-ink-soft py-8 text-center text-sm">
        No scores yet. Play a round and you&rsquo;ll be first on the board.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-2">
      {entries.map((entry, index) => (
        <li
          key={entry.id}
          className={cn(
            "border-line flex items-center gap-3 rounded-xl border px-3 py-2.5",
            entry.profileId === meId ? "bg-brand-soft border-brand/40" : "bg-surface",
          )}
        >
          <span className="text-ink-faint w-6 text-center font-mono text-sm font-semibold tabular-nums">
            {index + 1}
          </span>
          <Avatar name={entry.displayName} size={34} />
          <span className="min-w-0 flex-1 truncate font-semibold">
            {entry.displayName}
          </span>
          {index === 0 ? <Badge tone="brand">Top</Badge> : null}
          <span className="font-display font-extrabold tabular-nums">
            {entry.score.toLocaleString()}
            {unit ? <span className="text-ink-faint text-xs"> {unit}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
