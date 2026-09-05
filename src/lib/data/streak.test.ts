import { describe, expect, it } from "vitest";
import { advanceStreak, dayBefore, emptyStreak, streakAsOf, todayKey } from "./streak";

describe("todayKey", () => {
  it("is a UTC date, not a local one", () => {
    // 23:30 in UTC+13 is still the previous UTC day; the daily puzzle must
    // agree across timezones or two players get different words.
    expect(todayKey(new Date("2026-09-05T23:30:00Z"))).toBe("2026-09-05");
    expect(todayKey(new Date("2026-09-06T00:30:00Z"))).toBe("2026-09-06");
  });
});

describe("dayBefore", () => {
  it("steps back one day", () => {
    expect(dayBefore("2026-09-05")).toBe("2026-09-04");
  });

  it("crosses a month boundary", () => {
    expect(dayBefore("2026-09-01")).toBe("2026-08-31");
  });

  it("crosses a year boundary", () => {
    expect(dayBefore("2026-01-01")).toBe("2025-12-31");
  });

  it("handles a leap day", () => {
    expect(dayBefore("2028-03-01")).toBe("2028-02-29");
  });
});

describe("advanceStreak", () => {
  it("starts a streak at one", () => {
    expect(advanceStreak(emptyStreak, "2026-09-05").currentStreak).toBe(1);
  });

  it("continues across consecutive days", () => {
    let s = advanceStreak(emptyStreak, "2026-09-03");
    s = advanceStreak(s, "2026-09-04");
    s = advanceStreak(s, "2026-09-05");
    expect(s.currentStreak).toBe(3);
    expect(s.longestStreak).toBe(3);
  });

  it("does not double-count a second play on the same day", () => {
    const first = advanceStreak(emptyStreak, "2026-09-05");
    expect(advanceStreak(first, "2026-09-05")).toEqual(first);
  });

  it("resets after a missed day but keeps the longest", () => {
    let s = advanceStreak(emptyStreak, "2026-09-01");
    s = advanceStreak(s, "2026-09-02");
    s = advanceStreak(s, "2026-09-03");
    s = advanceStreak(s, "2026-09-06");
    expect(s.currentStreak).toBe(1);
    expect(s.longestStreak).toBe(3);
  });
});

describe("streakAsOf", () => {
  it("keeps a streak alive on the day after the last play", () => {
    const s = advanceStreak(emptyStreak, "2026-09-04");
    expect(streakAsOf(s, "2026-09-05").currentStreak).toBe(1);
  });

  it("shows zero once a day has been missed", () => {
    const s = advanceStreak(emptyStreak, "2026-09-01");
    expect(streakAsOf(s, "2026-09-05").currentStreak).toBe(0);
  });

  it("leaves an untouched streak alone", () => {
    expect(streakAsOf(emptyStreak, "2026-09-05")).toEqual(emptyStreak);
  });
});
