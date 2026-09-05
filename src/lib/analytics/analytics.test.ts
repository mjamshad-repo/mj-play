import { afterEach, describe, expect, it, vi } from "vitest";
import {
  configureAnalytics,
  isAnalyticsEnabled,
  track,
  type AnalyticsEvent,
} from "./index";
import { containsPersonalData, FORBIDDEN_KEYS } from "./events";
import { configureErrorReporter, reportError, scrubMessage } from "./errors";

afterEach(() => {
  configureAnalytics(null);
  configureErrorReporter(null);
});

describe("analytics", () => {
  it("is off until a sink is configured", () => {
    expect(isAnalyticsEnabled()).toBe(false);
    // Must not throw with no sink.
    track({ name: "game_start", props: { gameId: "snake" } });
  });

  it("delivers events once configured", () => {
    const events: AnalyticsEvent[] = [];
    configureAnalytics((e) => events.push(e));
    track({ name: "game_start", props: { gameId: "snake" } });
    expect(events).toHaveLength(1);
    expect(events[0]!.name).toBe("game_start");
  });

  it("never lets a sink failure break the caller", () => {
    configureAnalytics(() => {
      throw new Error("network down");
    });
    expect(() => track({ name: "game_start", props: { gameId: "snake" } })).not.toThrow();
  });

  it("drops an event carrying personal data rather than sending it", () => {
    const sink = vi.fn();
    configureAnalytics(sink);
    // Deliberately malformed against the type, as a bug would be.
    track({
      name: "game_start",
      props: { gameId: "snake", displayName: "Ada" },
    } as unknown as AnalyticsEvent);
    expect(sink).not.toHaveBeenCalled();
  });
});

describe("containsPersonalData", () => {
  it("flags every forbidden key, in any casing", () => {
    for (const key of FORBIDDEN_KEYS) {
      expect(containsPersonalData({ [key]: "x" })).toBe(true);
      expect(containsPersonalData({ [key.toUpperCase()]: "x" })).toBe(true);
    }
  });

  it("flags a forbidden key hidden inside a longer name", () => {
    expect(containsPersonalData({ playerEmailAddress: "x" })).toBe(true);
  });

  it("passes ordinary gameplay properties", () => {
    expect(containsPersonalData({ gameId: "snake", score: 10 })).toBe(false);
  });
});

describe("error scrubbing", () => {
  it("removes query strings, where invite codes live", () => {
    const scrubbed = scrubMessage(
      "Failed at https://mjplaynow.com/me?add=AB12CD34 while loading",
    );
    expect(scrubbed).not.toContain("AB12CD34");
    expect(scrubbed).toContain("[redacted]");
  });

  it("keeps the useful part of the message", () => {
    expect(scrubMessage("Cannot read property x of undefined")).toBe(
      "Cannot read property x of undefined",
    );
  });

  it("caps runaway messages", () => {
    expect(scrubMessage("x".repeat(5000))).toHaveLength(500);
  });

  it("scrubs the stack as well as the message", () => {
    const reported: Error[] = [];
    configureErrorReporter((e) => reported.push(e));
    const error = new Error("boom at https://a.test/x?token=secret");
    error.stack = "at https://a.test/x?token=secret";
    reportError(error);
    expect(reported[0]!.message).not.toContain("secret");
    expect(reported[0]!.stack).not.toContain("secret");
  });

  it("wraps a non-Error throw", () => {
    const reported: Error[] = [];
    configureErrorReporter((e) => reported.push(e));
    reportError("just a string");
    expect(reported[0]).toBeInstanceOf(Error);
    expect(reported[0]!.message).toBe("just a string");
  });

  it("is inert with no reporter configured", () => {
    expect(() => reportError(new Error("x"))).not.toThrow();
  });
});
