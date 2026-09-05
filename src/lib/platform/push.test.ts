import { describe, expect, it } from "vitest";
import {
  defaultPushPrefs,
  getPushPrefs,
  getStoredPushToken,
  isPushSupported,
  registerForPush,
  setPushPref,
} from "./push";

describe("push preferences", () => {
  it("starts with everything off", () => {
    // Opting a player in by default is the fastest route to an uninstall.
    expect(getPushPrefs()).toEqual(defaultPushPrefs);
    expect(Object.values(defaultPushPrefs).every((v) => v === false)).toBe(true);
  });

  it("stores a single topic without disturbing the others", () => {
    setPushPref("daily-reminder", true);
    const prefs = getPushPrefs();
    expect(prefs["daily-reminder"]).toBe(true);
    expect(prefs["ludo-turn"]).toBe(false);
  });

  it("survives a reload", () => {
    setPushPref("ludo-turn", true);
    expect(getPushPrefs()["ludo-turn"]).toBe(true);
  });

  it("fills in a topic missing from stored preferences", () => {
    localStorage.setItem("mjplay.push.prefs", JSON.stringify({ "ludo-turn": true }));
    expect(getPushPrefs()["daily-reminder"]).toBe(false);
  });
});

describe("registration on the web", () => {
  it("reports push as unsupported outside the native app", async () => {
    expect(isPushSupported()).toBe(false);
    expect(await registerForPush()).toEqual({ status: "unsupported" });
  });

  it("has no token before registering", () => {
    expect(getStoredPushToken()).toBeNull();
  });
});
