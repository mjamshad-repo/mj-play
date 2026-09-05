import { describe, expect, it } from "vitest";
import {
  afterAdShown,
  afterRound,
  DEFAULT_POLICY,
  emptyAdState,
  shouldShowInterstitial,
  type AdPolicy,
  type AdState,
} from "./policy";

const ON: AdPolicy = { ...DEFAULT_POLICY, enabled: true };

function ask(overrides: {
  policy?: AdPolicy;
  state?: Partial<AdState>;
  now?: number;
  hasRemovedAds?: boolean;
  gameInProgress?: boolean;
}) {
  return shouldShowInterstitial({
    policy: overrides.policy ?? ON,
    state: { ...emptyAdState, ...overrides.state },
    now: overrides.now ?? 10_000_000,
    hasRemovedAds: overrides.hasRemovedAds ?? false,
    gameInProgress: overrides.gameInProgress ?? false,
  });
}

const ready: Partial<AdState> = {
  roundsPlayed: 20,
  roundsSinceLastAd: 10,
  lastAdAt: null,
};

describe("default policy", () => {
  it("ships with ads off", () => {
    // Positioning is undecided, so the default must be the one that cannot
    // annoy anyone.
    expect(DEFAULT_POLICY.enabled).toBe(false);
    expect(ask({ policy: DEFAULT_POLICY, state: ready })).toEqual({
      show: false,
      reason: "disabled",
    });
  });
});

describe("shouldShowInterstitial", () => {
  it("shows once every condition is met", () => {
    expect(ask({ state: ready })).toEqual({ show: true });
  });

  it("never interrupts a live round", () => {
    expect(ask({ state: ready, gameInProgress: true })).toEqual({
      show: false,
      reason: "mid-game",
    });
  });

  it("respects a purchased ad removal", () => {
    expect(ask({ state: ready, hasRemovedAds: true })).toEqual({
      show: false,
      reason: "entitled",
    });
  });

  it("leaves new players alone during the grace period", () => {
    expect(ask({ state: { roundsPlayed: 2, roundsSinceLastAd: 99 } })).toEqual({
      show: false,
      reason: "grace",
    });
  });

  it("does not stack two ads back to back", () => {
    const now = 10_000_000;
    expect(
      ask({
        now,
        state: { ...ready, lastAdAt: now - 1000 },
      }),
    ).toEqual({ show: false, reason: "too-soon" });
  });

  it("waits the full round interval", () => {
    expect(ask({ state: { roundsPlayed: 20, roundsSinceLastAd: 1 } })).toEqual({
      show: false,
      reason: "not-due",
    });
  });

  it("shows again once the gap has passed", () => {
    const now = 10_000_000;
    expect(ask({ now, state: { ...ready, lastAdAt: now - ON.minGapMs - 1 } })).toEqual({
      show: true,
    });
  });

  it("puts the master switch ahead of every other rule", () => {
    expect(ask({ policy: { ...ON, enabled: false }, state: ready }).show).toBe(false);
  });
});

describe("state transitions", () => {
  it("counts rounds", () => {
    const state = afterRound(afterRound(emptyAdState));
    expect(state.roundsPlayed).toBe(2);
    expect(state.roundsSinceLastAd).toBe(2);
  });

  it("resets the round counter when an ad is shown", () => {
    const shown = afterAdShown({ ...emptyAdState, roundsSinceLastAd: 9 }, 500);
    expect(shown.roundsSinceLastAd).toBe(0);
    expect(shown.lastAdAt).toBe(500);
  });

  it("never shows more than one ad per interval over a long session", () => {
    let state = emptyAdState;
    let now = 0;
    let shown = 0;
    for (let round = 0; round < 200; round++) {
      now += 30_000; // a half-minute round
      state = afterRound(state);
      const decision = shouldShowInterstitial({
        policy: ON,
        state,
        now,
        hasRemovedAds: false,
        gameInProgress: false,
      });
      if (decision.show) {
        shown += 1;
        state = afterAdShown(state, now);
      }
    }
    // 200 rounds at 30s is 100 minutes; the 3-minute floor caps it near 33.
    expect(shown).toBeLessThanOrEqual(34);
    expect(shown).toBeGreaterThan(0);
  });
});

describe("configuration", () => {
  it("is off unless explicitly enabled, and can be killed at runtime", async () => {
    const { getAdPolicy, applyRemoteAdConfig, adsAreOff } = await import("./config");
    expect(adsAreOff()).toBe(true);

    applyRemoteAdConfig({ enabled: true });
    expect(getAdPolicy().enabled).toBe(true);

    // The property that matters after a bad release: off without a rebuild.
    applyRemoteAdConfig({ enabled: false });
    expect(adsAreOff()).toBe(true);

    applyRemoteAdConfig(null);
    expect(adsAreOff()).toBe(true);
  });
});
