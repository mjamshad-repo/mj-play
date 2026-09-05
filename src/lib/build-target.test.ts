import { afterEach, describe, expect, it } from "vitest";
import { getBuildTarget, isNativeBundle } from "./build-target";

const original = process.env.NEXT_PUBLIC_BUILD_TARGET;

afterEach(() => {
  process.env.NEXT_PUBLIC_BUILD_TARGET = original;
});

describe("build target", () => {
  it("reports the static target for the Android bundle", () => {
    process.env.NEXT_PUBLIC_BUILD_TARGET = "static";
    expect(getBuildTarget()).toBe("static");
    expect(isNativeBundle()).toBe(true);
  });

  it("defaults to the web target when unset", () => {
    delete process.env.NEXT_PUBLIC_BUILD_TARGET;
    expect(getBuildTarget()).toBe("web");
    expect(isNativeBundle()).toBe(false);
  });
});
