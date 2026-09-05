import { describe, expect, it } from "vitest";
import { decideBack, normalisePath, TAB_ROOTS } from "./backRouting";

const back = (path: string, canGoBack = true, exitArmed = false) =>
  decideBack({ path, canGoBack, exitArmed });

describe("normalisePath", () => {
  it("strips the trailing slash the static export adds", () => {
    expect(normalisePath("/games/")).toBe("/games");
    expect(normalisePath("/")).toBe("/");
  });
});

describe("decideBack", () => {
  it("leaves a game rather than exiting the app", () => {
    // The whole point: back mid-game must not cost the player their round.
    expect(back("/play/2048")).toBe("leave-game");
    expect(back("/play/ludo/", false)).toBe("leave-game");
  });

  it("walks history on a non-root screen", () => {
    expect(back("/offline")).toBe("history-back");
  });

  it("arms rather than exits on the first press at a tab root", () => {
    for (const root of TAB_ROOTS) {
      expect(back(root)).toBe("arm-exit");
    }
  });

  it("exits only on a second press", () => {
    expect(back("/", true, true)).toBe("exit");
  });

  it("arms an exit at a non-root screen with no history to walk", () => {
    expect(back("/offline", false)).toBe("arm-exit");
  });
});
