import { describe, expect, it } from "vitest";
import { maybeShowInterstitial, recordRoundForAds, showRewardedRetry } from "./ads";

describe("ads with the default configuration", () => {
  it("shows nothing, because ads ship switched off", async () => {
    expect(await maybeShowInterstitial({ gameInProgress: false })).toBe(false);
  });

  it("never shows during a live round", async () => {
    expect(await maybeShowInterstitial({ gameInProgress: true })).toBe(false);
  });

  it("reports rewarded video as unavailable off-device", async () => {
    expect(await showRewardedRetry()).toBe("unavailable");
  });

  it("does not accumulate ad state while disabled", () => {
    recordRoundForAds();
    recordRoundForAds();
    expect(localStorage.getItem("mjplay.ads.state")).toBeNull();
  });
});
