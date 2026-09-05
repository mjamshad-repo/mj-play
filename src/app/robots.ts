import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://mjplaynow.example";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // The play routes render an app shell with no indexable copy, and /me is
      // a personal page. Neither belongs in search results.
      disallow: ["/play/", "/me", "/offline"],
    },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
