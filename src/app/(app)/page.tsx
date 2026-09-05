import { PageHeader } from "@/components/nav/PageHeader";
import { Placeholder } from "@/components/nav/Placeholder";

export default function HomePage() {
  return (
    <>
      <PageHeader
        eyebrow="Tap. Play. Done."
        title="MJPlayNow"
        subtitle="Tiny games. Quick, fun, free. No download, no waiting."
      />
      <Placeholder cr="CR-13">
        The daily hero, quick-play grid and category rails land with discovery.
      </Placeholder>
    </>
  );
}
