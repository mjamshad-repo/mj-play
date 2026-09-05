"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { GameTile } from "@/components/GameTile";
import { Tabs } from "@/components/ui/Tabs";
import { CATEGORY_LABEL, type GameCard } from "@/games/catalogue";
import type { GameCategory } from "@/games/types";

const ORDER: GameCategory[] = ["puzzle", "arcade", "board"];

export function GamesGrid({ games }: { games: GameCard[] }) {
  const available = ORDER.filter((c) => games.some((g) => g.category === c));
  // Read on the client, not from server searchParams: the static export that
  // ships inside the Android app has no server to read a query string.
  const requested = useSearchParams().get("category");
  const [filter, setFilter] = useState<string>(
    requested && available.includes(requested as GameCategory) ? requested : "all",
  );

  const shown = filter === "all" ? games : games.filter((g) => g.category === filter);

  return (
    <div className="flex flex-col gap-4 px-5">
      <Tabs
        items={[
          { id: "all", label: "All" },
          ...available.map((c) => ({ id: c, label: CATEGORY_LABEL[c] })),
        ]}
        active={filter}
        onChange={setFilter}
      />
      <div className="grid grid-cols-2 gap-3">
        {shown.map((game) => (
          <GameTile key={game.id} game={game} />
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="text-ink-soft py-6 text-center text-sm">
          Nothing here yet. Try another category.
        </p>
      ) : null}
    </div>
  );
}
