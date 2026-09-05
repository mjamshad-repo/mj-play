"use client";

import { cn } from "@/lib/cn";
import { dayBefore } from "@/lib/data/streak";

/** Last five weeks of daily-puzzle activity, most recent bottom-right. */
export function StreakCalendar({
  solvedDates,
  today,
  weeks = 5,
}: {
  solvedDates: Set<string>;
  today: string;
  weeks?: number;
}) {
  const days: string[] = [];
  let cursor = today;
  for (let i = 0; i < weeks * 7; i++) {
    days.unshift(cursor);
    cursor = dayBefore(cursor);
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        className="grid grid-cols-7 gap-1.5"
        role="img"
        aria-label="Daily puzzle streak"
      >
        {days.map((day) => {
          const solved = solvedDates.has(day);
          return (
            <span
              key={day}
              title={day}
              className={cn(
                "aspect-square rounded-[0.3rem]",
                solved ? "bg-success" : "bg-surface-sunken",
                day === today && "ring-brand ring-2",
              )}
            />
          );
        })}
      </div>
      <p className="text-ink-faint text-xs">
        {solvedDates.size} solved in the last {weeks} weeks
      </p>
    </div>
  );
}
