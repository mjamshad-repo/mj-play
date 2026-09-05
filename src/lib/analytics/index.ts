import { getBuildTarget } from "@/lib/build-target";
import { containsPersonalData, type AnalyticsEvent } from "./events";

/**
 * A sink is whatever actually receives events. None is configured by default,
 * so the app ships with analytics off and a self-hosted or privacy-preserving
 * provider can be attached later without touching call sites.
 */
export type AnalyticsSink = (event: AnalyticsEvent) => void;

let sink: AnalyticsSink | null = null;
let enabled = false;

export function configureAnalytics(next: AnalyticsSink | null): void {
  sink = next;
  enabled = next !== null;
}

export function isAnalyticsEnabled(): boolean {
  return enabled;
}

/**
 * Records an event. Drops anything carrying a personal-looking property rather
 * than sending it — a leak is far more costly than a missing data point.
 */
export function track(event: AnalyticsEvent): void {
  if (!sink) return;
  if (containsPersonalData(event.props as Record<string, unknown>)) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`Dropped analytics event "${event.name}": personal data in props`);
    }
    return;
  }
  try {
    sink(event);
  } catch {
    // Analytics must never break the app it is measuring.
  }
}

export function trackAppOpen(native: boolean): void {
  track({ name: "app_open", props: { target: getBuildTarget(), native } });
}

export type { AnalyticsEvent } from "./events";
