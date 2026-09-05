import Link from "next/link";
import { DailyHero } from "@/components/DailyHero";
import { GameTile } from "@/components/GameTile";
import { PageHeader } from "@/components/nav/PageHeader";
import { Card } from "@/components/ui/Card";
import {
  allCards,
  byCategory,
  CATEGORY_BLURB,
  CATEGORY_LABEL,
  quickPlay,
  WHATS_NEW,
} from "@/games/catalogue";
import type { GameCategory } from "@/games/types";

const CATEGORIES: GameCategory[] = ["puzzle", "arcade", "board"];

export default function HomePage() {
  const cards = allCards();
  const quick = quickPlay(cards);

  return (
    <div className="flex flex-col gap-8 pb-4">
      <PageHeader
        eyebrow="Tap. Play. Done."
        title="MJPlayNow"
        subtitle="Tiny games. Quick, fun, free. No download, no waiting."
      />

      <DailyHero />

      <section className="flex flex-col gap-3">
        <SectionHead title="Quick play" href="/games" linkLabel="All games" />
        <div className="grid grid-cols-2 gap-3 px-5">
          {quick.map((game) => (
            <GameTile key={game.id} game={game} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHead title="Pick your mood" />
        <div className="flex flex-col gap-2 px-5">
          {CATEGORIES.filter((c) => byCategory(cards, c).length > 0).map((category) => (
            <Link
              key={category}
              href={`/games?category=${category}`}
              className="bg-surface border-line hover:border-line-strong flex items-center justify-between rounded-xl border px-4 py-3 transition"
            >
              <span className="flex flex-col">
                <span className="font-semibold">{CATEGORY_LABEL[category]}</span>
                <span className="text-ink-faint text-sm">{CATEGORY_BLURB[category]}</span>
              </span>
              <span className="text-ink-faint text-sm tabular-nums">
                {byCategory(cards, category).length}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHead title="What's new" />
        <div className="flex flex-col gap-2 px-5">
          {WHATS_NEW.map((entry) => (
            <Card key={entry.title} className="flex flex-col gap-1">
              <span className="font-semibold">{entry.title}</span>
              <span className="text-ink-soft text-sm">{entry.body}</span>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

function SectionHead({
  title,
  href,
  linkLabel,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-baseline justify-between px-5">
      <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
      {href ? (
        <Link href={href} className="text-brand text-sm font-semibold">
          {linkLabel} →
        </Link>
      ) : null}
    </div>
  );
}
