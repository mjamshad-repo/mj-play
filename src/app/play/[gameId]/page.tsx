import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GameHost } from "@/games/host/GameHost";
import { GAMES, getGame } from "@/games/registry";

/** Games render outside the tabbed shell so they get the entire screen. */
export function generateStaticParams() {
  return GAMES.map((game) => ({ gameId: game.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const game = getGame(gameId);
  if (!game) return { title: "Game not found" };
  const image = `/og/${game.id}.png`;
  return {
    title: game.title,
    description: game.tagline,
    openGraph: {
      title: `${game.title} · MJPlayNow`,
      description: game.tagline,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

export default async function PlayPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const game = getGame(gameId);
  if (!game) notFound();
  // useSearchParams (challenge links) needs a boundary for the static export.
  return (
    <Suspense fallback={null}>
      <GameHost gameId={game.id} />
    </Suspense>
  );
}
