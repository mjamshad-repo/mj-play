import { PageHeader } from "@/components/nav/PageHeader";
import { DailyClient } from "./DailyClient";

export const metadata = {
  title: "Daily",
  description: "One word. Six tries. The same puzzle for everyone, every day.",
};

export default function DailyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Today's puzzle"
        title="Daily"
        subtitle="One word. Six tries. Same for everyone."
      />
      <DailyClient />
    </>
  );
}
