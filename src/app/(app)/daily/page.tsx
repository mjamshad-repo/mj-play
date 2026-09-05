import { PageHeader } from "@/components/nav/PageHeader";
import { DailyClient } from "./DailyClient";

export const metadata = {
  title: "Daily",
  description: "One word. Six tries. The same puzzle for everyone, every day.",
  openGraph: {
    title: "Daily word · MJPlayNow",
    description: "One word. Six tries. The same puzzle for everyone, every day.",
    images: [{ url: "/og/daily.png", width: 1200, height: 630 }],
  },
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
