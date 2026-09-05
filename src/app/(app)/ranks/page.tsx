import { PageHeader } from "@/components/nav/PageHeader";
import { Placeholder } from "@/components/nav/Placeholder";

export const metadata = { title: "Ranks" };

export default function RanksPage() {
  return (
    <>
      <PageHeader title="Ranks" subtitle="Global, friends, and per-game boards." />
      <Placeholder cr="CR-06">Leaderboards arrive with the score service.</Placeholder>
    </>
  );
}
