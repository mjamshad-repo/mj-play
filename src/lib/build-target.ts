/**
 * Which of the two CR-01 build targets produced this bundle.
 *
 * Server-only capabilities (image optimization, route handlers, ISR) are absent
 * from the static export that ships inside the Android app, so anything relying
 * on them must branch on this rather than assume the web target.
 */
export type BuildTarget = "web" | "static";

export function getBuildTarget(): BuildTarget {
  return process.env.NEXT_PUBLIC_BUILD_TARGET === "static" ? "static" : "web";
}

/** True when running inside the Capacitor Android asset bundle (CR-16). */
export function isNativeBundle(): boolean {
  return getBuildTarget() === "static";
}
