/**
 * When an interstitial may be shown.
 *
 * Pure, because this is the part that decides how the app feels. Ads that
 * interrupt a run, appear before a player has had any fun, or stack up back to
 * back are the fastest route to an uninstall, so those rules are enforced here
 * rather than left to the ad SDK's defaults.
 */

export type AdPolicy = {
  /** Master switch. Off means no ad code runs at all. */
  enabled: boolean;
  /** Rounds played before the first interstitial is ever considered. */
  graceRounds: number;
  /** Show at most one interstitial per this many finished rounds. */
  everyNRounds: number;
  /** Minimum gap between interstitials. */
  minGapMs: number;
};

export const DEFAULT_POLICY: AdPolicy = {
  // Ships off. free2mobi's positioning is ad-free and ours is undecided, so the
  // safe default is the one that cannot annoy anybody.
  enabled: false,
  graceRounds: 5,
  everyNRounds: 4,
  minGapMs: 3 * 60 * 1000,
};

export type AdState = {
  roundsPlayed: number;
  roundsSinceLastAd: number;
  lastAdAt: number | null;
};

export const emptyAdState: AdState = {
  roundsPlayed: 0,
  roundsSinceLastAd: 0,
  lastAdAt: null,
};

export type AdDecision =
  | {
      show: false;
      reason: "disabled" | "entitled" | "grace" | "too-soon" | "not-due" | "mid-game";
    }
  | { show: true };

export function shouldShowInterstitial({
  policy,
  state,
  now,
  hasRemovedAds,
  gameInProgress,
}: {
  policy: AdPolicy;
  state: AdState;
  now: number;
  hasRemovedAds: boolean;
  gameInProgress: boolean;
}): AdDecision {
  if (!policy.enabled) return { show: false, reason: "disabled" };
  if (hasRemovedAds) return { show: false, reason: "entitled" };
  // Never interrupt a live round, whatever the counters say.
  if (gameInProgress) return { show: false, reason: "mid-game" };
  if (state.roundsPlayed < policy.graceRounds) return { show: false, reason: "grace" };
  if (state.lastAdAt !== null && now - state.lastAdAt < policy.minGapMs) {
    return { show: false, reason: "too-soon" };
  }
  if (state.roundsSinceLastAd < policy.everyNRounds) {
    return { show: false, reason: "not-due" };
  }
  return { show: true };
}

export function afterRound(state: AdState): AdState {
  return {
    ...state,
    roundsPlayed: state.roundsPlayed + 1,
    roundsSinceLastAd: state.roundsSinceLastAd + 1,
  };
}

export function afterAdShown(state: AdState, now: number): AdState {
  return { ...state, roundsSinceLastAd: 0, lastAdAt: now };
}
