import type { NextConfig } from "next";

/**
 * Dual build target (CR-01).
 *
 *   npm run build:web     → server-rendered target for Vercel. Per-game SEO
 *                           landing pages, OG images, dynamic routes.
 *   npm run build:static  → fully static export in ./out, consumed as the
 *                           Capacitor Android asset bundle (CR-16).
 *
 * Both targets build from this one config so the Android bundle never drifts
 * from the website. Anything server-only must be feature-detected against
 * `isStatic` rather than assumed present.
 */
const isStatic = process.env.BUILD_TARGET === "static";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isStatic
    ? {
        output: "export",
        // The Android shell serves files from the local filesystem, so there is
        // no image optimizer and no trailing-slash-free routing available.
        images: { unoptimized: true },
        trailingSlash: true,
      }
    : {}),
  env: {
    NEXT_PUBLIC_BUILD_TARGET: isStatic ? "static" : "web",
  },
};

export default nextConfig;
