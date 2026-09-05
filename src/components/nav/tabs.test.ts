import { describe, expect, it } from "vitest";
import { activeTabHref } from "./tabs";

describe("activeTabHref", () => {
  it("lights Home only for the root path", () => {
    expect(activeTabHref("/")).toBe("/");
  });

  it("keeps the section tab lit on nested routes", () => {
    expect(activeTabHref("/games/2048")).toBe("/games");
    expect(activeTabHref("/ranks/snake")).toBe("/ranks");
  });

  it("tolerates the trailing slashes the static export produces", () => {
    // build:static sets trailingSlash, so the Android bundle sees "/games/".
    expect(activeTabHref("/games/")).toBe("/games");
    expect(activeTabHref("/")).toBe("/");
  });

  it("falls back to Home for unknown routes", () => {
    expect(activeTabHref("/nothing-here")).toBe("/");
  });
});
