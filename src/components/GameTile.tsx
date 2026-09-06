import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { GameArt } from "@/components/GameArt";
import type { GameCard } from "@/games/catalogue";
import { CATEGORY_LABEL } from "@/games/catalogue";
import { cn } from "@/lib/cn";

const CATEGORY_TONE = {
  puzzle: "brand",
  arcade: "accent",
  board: "success",
} as const;

export function GameTile({ game, className }: { game: GameCard; className?: string }) {
  return (
    <Link
      href={`/games/${game.id}`}
      className={cn(
        "bg-surface border-line hover:border-line-strong rounded-card flex flex-col gap-2 border p-3 shadow-sm transition hover:shadow-md",
        className,
      )}
    >
      <div aria-hidden="true" className="h-20 overflow-hidden rounded-lg">
        <GameArt gameId={game.id} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="font-display truncate font-bold tracking-tight">
          {game.title}
        </span>
        <Badge tone={CATEGORY_TONE[game.category]}>{CATEGORY_LABEL[game.category]}</Badge>
      </div>
      <span className="text-ink-soft line-clamp-2 text-sm">{game.tagline}</span>
    </Link>
  );
}
