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
  return game
    ? { title: game.title, description: game.tagline }
    : { title: "Game not found" };
}

export default async function PlayPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const game = getGame(gameId);
  if (!game) notFound();
  return <GameHost gameId={game.id} />;
}
