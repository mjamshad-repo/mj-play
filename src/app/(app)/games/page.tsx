import { GameCard } from "@/components/GameCard";
import { PageHeader } from "@/components/nav/PageHeader";
import { GAMES } from "@/games/registry";

export const metadata = { title: "Games" };

export default function GamesPage() {
  return (
    <>
      <PageHeader title="Games" subtitle="Tap one. It starts straight away." />
      <div className="grid grid-cols-2 gap-3 px-5">
        {GAMES.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </div>
    </>
  );
}
