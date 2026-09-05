export type TabDef = {
  href: string;
  label: string;
  /** Inline SVG path data, so the bar costs no extra request and no icon font. */
  icon: string;
};

export const TABS: TabDef[] = [
  {
    href: "/",
    label: "Home",
    icon: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  },
  {
    href: "/games",
    label: "Games",
    icon: "M4 5h6v6H4zM14 5h6v6h-6zM4 13h6v6H4zM14 13h6v6h-6z",
  },
  {
    href: "/daily",
    label: "Daily",
    icon: "M7 2v3M17 2v3M3.5 9h17M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  },
  {
    href: "/ranks",
    label: "Ranks",
    icon: "M8 21h8M12 17v4M6 4h12v5a6 6 0 0 1-12 0zM6 5H4a2 2 0 0 0 0 4h2M18 5h2a2 2 0 0 1 0 4h-2",
  },
  {
    href: "/me",
    label: "Me",
    icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0z",
  },
];

/**
 * Longest-prefix match, so /games/2048 keeps the Games tab lit. "/" is exact —
 * every route starts with it.
 */
export function activeTabHref(pathname: string): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  const match = TABS.filter((t) => t.href !== "/" && path.startsWith(t.href)).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
  return match?.href ?? "/";
}
