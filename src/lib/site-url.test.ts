import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { siteUrl } from "./site-url";

const KEYS = [
  "NEXT_PUBLIC_SITE_URL",
  "VERCEL_ENV",
  "VERCEL_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
] as const;

const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe("siteUrl", () => {
  it("falls back to localhost in development", () => {
    expect(siteUrl()).toBe("http://localhost:3000");
  });

  it("prefers an explicitly configured custom domain", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://mjplaynow.com";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "mjplaynow.vercel.app";
    expect(siteUrl()).toBe("https://mjplaynow.com");
  });

  it("uses the Vercel production domain when nothing is configured", () => {
    // A fresh deploy must advertise itself correctly with zero setup.
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "mjplaynow.vercel.app";
    expect(siteUrl()).toBe("https://mjplaynow.vercel.app");
  });

  it("advertises the deployment domain on a preview build", () => {
    // A preview claiming to be production would have Google index it and
    // share cards point at the wrong build.
    process.env.VERCEL_ENV = "preview";
    process.env.VERCEL_URL = "mjplaynow-abc123.vercel.app";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "mjplaynow.vercel.app";
    expect(siteUrl()).toBe("https://mjplaynow-abc123.vercel.app");
  });

  it("adds a scheme to the bare host Vercel provides", () => {
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "mjplaynow.vercel.app";
    expect(siteUrl()).toMatch(/^https:\/\//);
  });

  it("strips a trailing slash so joined paths never double up", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://mjplaynow.com/";
    expect(siteUrl()).toBe("https://mjplaynow.com");
  });

  it("leaves an explicit http origin alone", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:4321";
    expect(siteUrl()).toBe("http://localhost:4321");
  });

  it("never returns the old placeholder domain", () => {
    // Regression guard: three files used to default to mjplaynow.example,
    // which would have shipped a sitemap pointing at a domain that does not exist.
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "mjplaynow.vercel.app";
    expect(siteUrl()).not.toContain("example");
  });
});
