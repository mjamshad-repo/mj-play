import { DEFAULT_POLICY, type AdPolicy } from "./policy";

/**
 * Ad configuration.
 *
 * Read from the environment at build time and overridable at runtime, so ads
 * can be switched off entirely without shipping a new build — which is the one
 * property that matters if a placement turns out to be a mistake after release.
 */
let runtimeOverride: Partial<AdPolicy> | null = null;

function fromEnv(): Partial<AdPolicy> {
  const enabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";
  return { enabled };
}

export function getAdPolicy(): AdPolicy {
  return { ...DEFAULT_POLICY, ...fromEnv(), ...(runtimeOverride ?? {}) };
}

/** Applied from a remote kill switch on launch. */
export function applyRemoteAdConfig(config: Partial<AdPolicy> | null): void {
  runtimeOverride = config;
}

export function adsAreOff(): boolean {
  return !getAdPolicy().enabled;
}
