import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // The play routes render an app shell with no indexable copy, and /me is
      // a personal page. Neither belongs in search results.
      disallow: ["/play/", "/me", "/offline"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
