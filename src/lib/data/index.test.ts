import { afterEach, describe, expect, it } from "vitest";
import { getDataAdapter, isBackendConfigured, resetDataAdapter } from "./index";

afterEach(() => {
  resetDataAdapter();
});

describe("adapter selection", () => {
  it("reports no backend when credentials are absent", () => {
    expect(isBackendConfigured()).toBe(false);
  });

  it("falls back to the on-device adapter", async () => {
    expect((await getDataAdapter()).kind).toBe("local");
  });

  it("returns the same instance on repeat calls", async () => {
    expect(await getDataAdapter()).toBe(await getDataAdapter());
  });
});
