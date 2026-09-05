import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { PageHeader } from "@/components/nav/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { CATEGORY_LABEL, allCards, toCard } from "@/games/catalogue";
import { GameTile } from "@/components/GameTile";

/**
 * The indexable landing page for a game. Separate from /play/[gameId] on
 * purpose: the play route is a full-screen app surface with no readable copy,
 * which is exactly what a search engine cannot use.
 */
export function generateStaticParams() {
  return allCards().map((game) => ({ gameId: game.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const game = toCard(gameId);
  if (!game) return { title: "Game not found" };

  const title = `${game.title} — play free, no download`;
  return {
    title: game.title,
    description: game.tagline,
    alternates: { canonical: `/games/${game.id}` },
    openGraph: {
      title,
      description: game.tagline,
      images: [{ url: `/og/${game.id}.png`, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" as const, images: [`/og/${game.id}.png`] },
  };
}

export default async function GameLandingPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const game = toCard(gameId);
  if (!game) notFound();

  const related = allCards()
    .filter((g) => g.id !== game.id)
    .slice(0, 4);
  const minutes = Math.max(1, Math.round(game.typicalSeconds / 60));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.tagline,
    genre: CATEGORY_LABEL[game.category],
    playMode: game.id === "ludo" ? "MultiPlayer" : "SinglePlayer",
    applicationCategory: "Game",
    operatingSystem: "Any",
    url: `/games/${game.id}`,
    image: `/og/${game.id}.png`,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHeader
        eyebrow={CATEGORY_LABEL[game.category]}
        title={game.title}
        subtitle={game.tagline}
      />
      <div className="flex flex-col gap-6 px-5">
        <Link
          href={`/play/${game.id}`}
          className={buttonClasses({ size: "lg", fullWidth: true })}
        >
          Play {game.title}
        </Link>

        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge tone="brand">{CATEGORY_LABEL[game.category]}</Badge>
            <Badge>≈ {minutes} min</Badge>
            {game.ranked ? <Badge tone="success">Leaderboard</Badge> : null}
            <Badge tone="accent">Free</Badge>
          </div>
          <p className="text-ink-soft text-sm">
            {game.title} runs in your browser — no download and no account. Your progress
            is saved on this device, and signing in is only needed to compare scores with
            other players.
          </p>
        </Card>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold tracking-tight">More games</h2>
          <div className="grid grid-cols-2 gap-3">
            {related.map((other) => (
              <GameTile key={other.id} game={other} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
