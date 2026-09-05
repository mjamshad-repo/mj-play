import type { MetadataRoute } from "next";
import { allCards } from "@/games/catalogue";

export const dynamic = "force-static";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://mjplaynow.example";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes = [
    { path: "/", priority: 1 },
    { path: "/games", priority: 0.9 },
    { path: "/daily", priority: 0.9 },
    { path: "/ranks", priority: 0.6 },
    { path: "/about", priority: 0.4 },
    { path: "/contact", priority: 0.3 },
    { path: "/privacy", priority: 0.3 },
    { path: "/terms", priority: 0.3 },
  ];

  return [
    ...staticRoutes.map(({ path, priority }) => ({
      url: `${BASE}${path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority,
    })),
    // Landing pages, not the play routes: /play is a full-screen app surface
    // with no readable copy for a crawler to index.
    ...allCards().map((game) => ({
      url: `${BASE}/games/${game.id}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
