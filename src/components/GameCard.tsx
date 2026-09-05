import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import type { GameEntry } from "@/games/registry";

const CATEGORY_TONE = {
  puzzle: "brand",
  arcade: "accent",
  board: "success",
} as const;

export function GameCard({ game }: { game: GameEntry }) {
  return (
    <Link
      href={`/play/${game.id}`}
      className="bg-surface border-line hover:border-line-strong rounded-card flex flex-col gap-2 border p-4 shadow-sm transition hover:shadow-md"
    >
      <div
        aria-hidden="true"
        className="h-20 rounded-lg [background-image:var(--gradient-candy)]"
      />
      <div className="flex items-start justify-between gap-2">
        <span className="font-display font-bold tracking-tight">{game.title}</span>
        <Badge tone={CATEGORY_TONE[game.category]}>{game.category}</Badge>
      </div>
      <span className="text-ink-soft text-sm">{game.tagline}</span>
    </Link>
  );
}
