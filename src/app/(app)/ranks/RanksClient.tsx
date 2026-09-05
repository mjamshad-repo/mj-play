"use client";

import { useState } from "react";
import { Leaderboard } from "@/components/Leaderboard";
import { Tabs } from "@/components/ui/Tabs";
import { isBackendConfigured, type LeaderboardScope } from "@/lib/data";
import type { GameMeta } from "@/games/types";

export function RanksClient({ games }: { games: Array<Pick<GameMeta, "id" | "title">> }) {
  const [gameId, setGameId] = useState(games[0]?.id ?? "");
  const [scope, setScope] = useState<LeaderboardScope>("global");

  if (games.length === 0) {
    return <p className="text-ink-soft px-5">No ranked games yet.</p>;
  }

  return (
    <div className="flex flex-col gap-4 px-5">
      <Tabs
        items={games.map((g) => ({ id: g.id, label: g.title }))}
        active={gameId}
        onChange={setGameId}
      />
      <Tabs
        items={[
          { id: "global", label: "Global" },
          { id: "friends", label: "Friends" },
        ]}
        active={scope}
        onChange={(id) => setScope(id as LeaderboardScope)}
      />
      {!isBackendConfigured() ? (
        <p className="text-ink-faint text-xs">
          Showing your scores from this device. Sign in to compare with everyone else.
        </p>
      ) : null}
      <Leaderboard gameId={gameId} scope={scope} />
    </div>
  );
}
