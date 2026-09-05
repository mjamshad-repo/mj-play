import { Suspense } from "react";
import { PageHeader } from "@/components/nav/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { allCards } from "@/games/catalogue";
import { GamesGrid } from "./GamesGrid";

export const metadata = {
  title: "Games",
  description: "Every game on MJPlayNow — puzzle, arcade and board.",
};

export default function GamesPage() {
  return (
    <>
      <PageHeader title="Games" subtitle="Tap one. It starts straight away." />
      {/* useSearchParams needs a boundary for the statically exported build. */}
      <Suspense fallback={<Skeleton className="mx-5 h-64" />}>
        <GamesGrid games={allCards()} />
      </Suspense>
    </>
  );
}
