import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import type { GameCard } from "@/games/catalogue";
import { CATEGORY_LABEL } from "@/games/catalogue";
import { cn } from "@/lib/cn";

const CATEGORY_TONE = {
  puzzle: "brand",
  arcade: "accent",
  board: "success",
} as const;

/** Distinct artwork per game, generated from its id so no assets are shipped. */
function artFor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  const hue = Math.abs(hash) % 360;
  return `linear-gradient(135deg, hsl(${hue} 78% 62%), hsl(${(hue + 42) % 360} 82% 56%))`;
}

export function GameTile({ game, className }: { game: GameCard; className?: string }) {
  return (
    <Link
      href={`/games/${game.id}`}
      className={cn(
        "bg-surface border-line hover:border-line-strong rounded-card flex flex-col gap-2 border p-3 shadow-sm transition hover:shadow-md",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="relative h-20 overflow-hidden rounded-lg"
        style={{ backgroundImage: artFor(game.id) }}
      >
        <span className="font-display absolute inset-0 flex items-center justify-center text-3xl font-extrabold text-white/85">
          {game.title.slice(0, 2)}
        </span>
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
