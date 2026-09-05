"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { getDataAdapter, todayKey } from "@/lib/data";

/** The retention engine gets the top slot on Home. */
export function DailyHero() {
  const [played, setPlayed] = useState<boolean | null>(null);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const adapter = await getDataAdapter();
      const [result, current] = await Promise.all([
        adapter.getDailyResult(todayKey()),
        adapter.getStreak(),
      ]);
      if (cancelled) return;
      setPlayed(result !== null);
      setStreak(current.currentStreak);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="mx-5 flex flex-col gap-3 rounded-2xl p-5 [background-image:var(--gradient-cta)]">
      <p className="text-cta-ink/85 font-mono text-[0.7rem] font-semibold uppercase tracking-[0.14em]">
        Today&rsquo;s puzzle
      </p>
      <h2 className="font-display text-cta-ink text-2xl font-extrabold tracking-tight">
        Daily word
      </h2>
      <p className="text-cta-ink/85 text-sm">
        One word. Six tries. The same puzzle for everyone.
      </p>
      <div className="text-cta-ink/85 flex items-center gap-4 text-xs font-semibold">
        <span>🔥 Streak {streak}</span>
        {played === true ? <span>✓ Played today</span> : null}
      </div>
      <Link
        href="/daily"
        className={buttonClasses({
          variant: "secondary",
          size: "lg",
          className: "mt-1 w-full",
        })}
      >
        {played ? "See today's result" : "Play today's word"}
      </Link>
    </section>
  );
}
