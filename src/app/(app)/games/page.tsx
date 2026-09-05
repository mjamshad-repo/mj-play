import { PageHeader } from "@/components/nav/PageHeader";
import { Placeholder } from "@/components/nav/Placeholder";

export const metadata = { title: "Games" };

export default function GamesPage() {
  return (
    <>
      <PageHeader title="Games" subtitle="Everything, filterable by category." />
      <Placeholder cr="CR-07 → CR-11">The catalogue fills in as games ship.</Placeholder>
    </>
  );
}
