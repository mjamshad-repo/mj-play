/**
 * The canonical origin for this deployment.
 *
 * Used by metadataBase, the sitemap and robots.txt, so getting it wrong is not
 * cosmetic: Open Graph image URLs resolve against it, and a sitemap full of
 * URLs on a domain that does not exist is worse than no sitemap at all.
 *
 * Resolution order:
 *  1. NEXT_PUBLIC_SITE_URL — set this once a custom domain is attached.
 *  2. VERCEL_PROJECT_PRODUCTION_URL — the stable production domain, so a fresh
 *     deploy is correct before anyone configures anything.
 *  3. VERCEL_URL — the per-deployment domain, which is what a preview build
 *     should advertise rather than claiming to be production.
 *  4. localhost, for development.
 *
 * These are read at build time on the server; the Vercel variables are not
 * NEXT_PUBLIC_ and are deliberately never shipped to the browser.
 */
function normalise(url: string): string {
  const withScheme = /^https?:\/\//.test(url) ? url : `https://${url}`;
  return withScheme.replace(/\/+$/, "");
}

export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return normalise(explicit);

  const isPreview = process.env.VERCEL_ENV === "preview";
  const deployment = process.env.VERCEL_URL;
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;

  if (isPreview && deployment) return normalise(deployment);
  if (production) return normalise(production);
  if (deployment) return normalise(deployment);

  return "http://localhost:3000";
}
