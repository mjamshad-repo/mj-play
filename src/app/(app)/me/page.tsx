import { PageHeader } from "@/components/nav/PageHeader";
import { Placeholder } from "@/components/nav/Placeholder";

export const metadata = { title: "Me" };

export default function MePage() {
  return (
    <>
      <PageHeader title="Me" subtitle="Your stats, streaks and settings." />
      <Placeholder cr="CR-14">Profile, achievements and the streak calendar.</Placeholder>
    </>
  );
}
