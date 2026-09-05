import { Card } from "@/components/ui/Card";

/** Marks a tab whose real content arrives in a later CR. */
export function Placeholder({ cr, children }: { cr: string; children: React.ReactNode }) {
  return (
    <Card className="mx-5 flex flex-col gap-1">
      <span className="text-ink-faint font-mono text-xs font-semibold">{cr}</span>
      <span className="text-ink-soft text-sm">{children}</span>
    </Card>
  );
}
