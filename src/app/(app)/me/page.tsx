import { Suspense } from "react";
import { PageHeader } from "@/components/nav/PageHeader";
import { MeClient } from "./MeClient";

export const metadata = { title: "Me" };

export default function MePage() {
  return (
    <>
      <PageHeader title="Me" subtitle="Your stats, streaks and settings." />
      {/* useSearchParams (invite links) needs a boundary for the static export. */}
      <Suspense fallback={null}>
        <MeClient />
      </Suspense>
    </>
  );
}
