"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { activeTabHref, TABS } from "./tabs";

export function BottomTabBar() {
  const active = activeTabHref(usePathname() ?? "/");

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "bg-surface/85 border-line fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-lg",
        // Sits above the home indicator on iOS and gesture nav on Android.
        "pb-[env(safe-area-inset-bottom)]",
      )}
    >
      <ul className="mx-auto flex max-w-lg items-stretch">
        {TABS.map((tab) => {
          const selected = tab.href === active;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[0.68rem] font-semibold transition",
                  selected ? "text-brand" : "text-ink-faint hover:text-ink-soft",
                )}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={selected ? 2.2 : 1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={tab.icon} />
                </svg>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
