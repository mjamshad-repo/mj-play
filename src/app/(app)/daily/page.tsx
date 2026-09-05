import { PageHeader } from "@/components/nav/PageHeader";
import { Placeholder } from "@/components/nav/Placeholder";

export const metadata = { title: "Daily" };

export default function DailyPage() {
  return (
    <>
      <PageHeader title="Daily" subtitle="One puzzle a day. Same word for everyone." />
      <Placeholder cr="CR-10">The daily word puzzle and streak calendar.</Placeholder>
    </>
  );
}
