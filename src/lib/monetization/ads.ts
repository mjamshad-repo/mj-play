/**
 * AdMob bridge.
 *
 * The plugin is imported dynamically and only when ads are switched on and the
 * app is running natively, so the web bundle carries none of it and a build with
 * ads off has no ad code path at all.
 */
import { isNative } from "@/lib/platform/native";
import { readKey, writeKey } from "@/lib/platform/storage";
import { adsAreOff, getAdPolicy } from "./config";
import { hasRemovedAds } from "./entitlements";
import {
  afterAdShown,
  afterRound,
  emptyAdState,
  shouldShowInterstitial,
  type AdState,
} from "./policy";

const STATE_KEY = "mjplay.ads.state";

function loadState(): AdState {
  return readKey<AdState>(STATE_KEY) ?? emptyAdState;
}

function saveState(state: AdState): void {
  writeKey(STATE_KEY, state);
}

export function recordRoundForAds(): void {
  if (adsAreOff()) return;
  saveState(afterRound(loadState()));
}

type AdMobModule = {
  AdMob: {
    initialize: (options: Record<string, unknown>) => Promise<void>;
    prepareInterstitial: (options: Record<string, unknown>) => Promise<unknown>;
    showInterstitial: () => Promise<unknown>;
    prepareRewardVideoAd: (options: Record<string, unknown>) => Promise<unknown>;
    showRewardVideoAd: () => Promise<{ type?: string; amount?: number }>;
  };
};

async function loadAdMob(): Promise<AdMobModule["AdMob"] | null> {
  try {
    // Dynamic so the plugin is only fetched when ads are actually on; a build
    // with ads off never pulls it into a chunk the player downloads.
    const mod = (await import("@capacitor-community/admob")) as unknown as AdMobModule;
    return mod.AdMob ?? null;
  } catch {
    return null;
  }
}

/** Shows an interstitial if the policy allows it. Returns whether one appeared. */
export async function maybeShowInterstitial({
  gameInProgress,
}: {
  gameInProgress: boolean;
}): Promise<boolean> {
  if (adsAreOff() || !isNative()) return false;

  const state = loadState();
  const decision = shouldShowInterstitial({
    policy: getAdPolicy(),
    state,
    now: Date.now(),
    hasRemovedAds: hasRemovedAds(),
    gameInProgress,
  });
  if (!decision.show) return false;

  const admob = await loadAdMob();
  if (!admob) return false;

  try {
    await admob.prepareInterstitial({
      adId: process.env.NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID ?? "",
    });
    await admob.showInterstitial();
    saveState(afterAdShown(state, Date.now()));
    return true;
  } catch {
    // A failed ad must never cost the player their place in the app.
    return false;
  }
}

export type RewardOutcome = "rewarded" | "dismissed" | "unavailable";

/**
 * Rewarded retry. Offered, never forced: the player has already lost, and the
 * offer only appears if they ask for it.
 */
export async function showRewardedRetry(): Promise<RewardOutcome> {
  if (adsAreOff() || !isNative() || hasRemovedAds()) return "unavailable";

  const admob = await loadAdMob();
  if (!admob) return "unavailable";

  try {
    await admob.prepareRewardVideoAd({
      adId: process.env.NEXT_PUBLIC_ADMOB_REWARDED_ID ?? "",
    });
    const reward = await admob.showRewardVideoAd();
    return reward && typeof reward.amount === "number" && reward.amount > 0
      ? "rewarded"
      : "dismissed";
  } catch {
    return "unavailable";
  }
}
