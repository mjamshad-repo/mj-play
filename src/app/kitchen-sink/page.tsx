"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useTheme } from "@/lib/theme/ThemeProvider";
import type { ThemePreference } from "@/lib/theme/theme";

const THEMES: ThemePreference[] = ["light", "system", "dark"];

/**
 * Every primitive in one place, so a token change can be eyeballed in both
 * themes without hunting through the app.
 */
export default function KitchenSink() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tab, setTab] = useState("all");
  const { preference, setPreference } = useTheme();
  const toast = useToast();

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-10">
      <header className="flex flex-col gap-2">
        <p className="text-brand font-mono text-xs font-semibold uppercase tracking-[0.14em]">
          CR-02
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          Design system
        </h1>
        <p className="text-ink-soft">
          Every primitive, both themes, no hardcoded colours.
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-ink-faint text-xs font-semibold uppercase tracking-wider">
          Theme
        </h2>
        <div className="flex gap-2">
          {THEMES.map((t) => (
            <Button
              key={t}
              size="sm"
              variant={preference === t ? "primary" : "secondary"}
              onClick={() => setPreference(t)}
            >
              {t}
            </Button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-ink-faint text-xs font-semibold uppercase tracking-wider">
          Buttons
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button>Play now</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-ink-faint text-xs font-semibold uppercase tracking-wider">
          Badges
        </h2>
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="brand">Puzzle</Badge>
          <Badge tone="accent">New</Badge>
          <Badge tone="success">Streak 12</Badge>
          <Badge tone="warn">Beta</Badge>
          <Badge tone="danger">Offline</Badge>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-ink-faint text-xs font-semibold uppercase tracking-wider">
          Cards, avatars, skeletons
        </h2>
        <Card interactive className="flex items-center gap-3">
          <Avatar name="Ada Lovelace" />
          <div className="flex flex-col">
            <span className="font-semibold">Ada Lovelace</span>
            <span className="text-ink-faint text-sm">Best 2048 score · 18,432</span>
          </div>
          <Badge tone="brand" className="ml-auto">
            #1
          </Badge>
        </Card>
        <Card className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-ink-faint text-xs font-semibold uppercase tracking-wider">
          Tabs
        </h2>
        <Tabs
          items={[
            { id: "all", label: "All" },
            { id: "puzzle", label: "Puzzle" },
            { id: "arcade", label: "Arcade" },
            { id: "board", label: "Board" },
          ]}
          active={tab}
          onChange={setTab}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-ink-faint text-xs font-semibold uppercase tracking-wider">
          Overlays
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setSheetOpen(true)}>
            Open sheet
          </Button>
          <Button variant="secondary" onClick={() => toast("Score saved", "success")}>
            Success toast
          </Button>
          <Button variant="secondary" onClick={() => toast("Could not save", "danger")}>
            Error toast
          </Button>
        </div>
      </section>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="2048">
        <p className="text-ink-soft text-sm">
          Slide tiles, merge matching numbers, reach 2048. Your board is saved as you go.
        </p>
        <Button fullWidth size="lg" onClick={() => setSheetOpen(false)}>
          Play
        </Button>
      </Sheet>
    </main>
  );
}
