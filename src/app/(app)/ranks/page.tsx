import { PageHeader } from "@/components/nav/PageHeader";
import { GAMES } from "@/games/registry";
import { RanksClient } from "./RanksClient";

export const metadata = { title: "Ranks" };

export default function RanksPage() {
  // Only serialisable fields cross into the client component; a GameEntry
  // carries its dynamic-import function and cannot be passed whole.
  const ranked = GAMES.filter((g) => g.score.type !== "none").map((g) => ({
    id: g.id,
    title: g.title,
  }));

  return (
    <>
      <PageHeader title="Ranks" subtitle="Global, friends, and per-game boards." />
      <RanksClient games={ranked} />
    </>
  );
}
