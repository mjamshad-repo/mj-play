import { describe, expect, it } from "vitest";
import {
  buildChallengeUrl,
  buildInviteUrl,
  challengeText,
  parseChallenge,
  parseInvite,
} from "./links";

const ORIGIN = "https://mjplaynow.com";

describe("challenge links", () => {
  it("round-trips a challenge", () => {
    const url = buildChallengeUrl(ORIGIN, { gameId: "snake", score: 240, from: "Ada" });
    const parsed = parseChallenge("snake", new URL(url).searchParams);
    expect(parsed).toEqual({ gameId: "snake", score: 240, from: "Ada" });
  });

  it("points at the game it challenges", () => {
    const url = buildChallengeUrl(ORIGIN, { gameId: "2048", score: 10, from: "Ada" });
    expect(new URL(url).pathname).toBe("/play/2048");
  });

  it("returns null when there is no challenge", () => {
    expect(parseChallenge("snake", new URLSearchParams())).toBeNull();
  });

  it("rejects a non-numeric score", () => {
    expect(parseChallenge("snake", new URLSearchParams("beat=lots"))).toBeNull();
  });

  it("rejects a negative or fractional score", () => {
    expect(parseChallenge("snake", new URLSearchParams("beat=-5"))).toBeNull();
    expect(parseChallenge("snake", new URLSearchParams("beat=1.5"))).toBeNull();
  });

  it("falls back to a neutral name when none is given", () => {
    expect(parseChallenge("snake", new URLSearchParams("beat=10"))?.from).toBe(
      "A friend",
    );
  });

  it("truncates an overlong name rather than rendering it whole", () => {
    const long = "x".repeat(200);
    const url = buildChallengeUrl(ORIGIN, { gameId: "snake", score: 5, from: long });
    expect(parseChallenge("snake", new URL(url).searchParams)!.from).toHaveLength(24);
  });

  it("escapes a name that would otherwise break the query string", () => {
    const url = buildChallengeUrl(ORIGIN, {
      gameId: "snake",
      score: 5,
      from: "A&B=C ?x",
    });
    expect(parseChallenge("snake", new URL(url).searchParams)!.from).toBe("A&B=C ?x");
  });

  it("writes a share message containing the score and link", () => {
    const challenge = { gameId: "snake", score: 1234, from: "Ada" };
    const url = buildChallengeUrl(ORIGIN, challenge);
    const text = challengeText(challenge, url);
    expect(text).toContain("Ada");
    expect(text).toContain("1,234");
    expect(text).toContain(url);
  });
});

describe("invite links", () => {
  it("round-trips a friend code", () => {
    const url = buildInviteUrl(ORIGIN, "ab12cd34");
    expect(parseInvite(new URL(url).searchParams)).toBe("AB12CD34");
  });

  it("ignores a missing or malformed code", () => {
    expect(parseInvite(new URLSearchParams())).toBeNull();
    expect(parseInvite(new URLSearchParams("add=x"))).toBeNull();
  });

  it("rejects hostile input rather than sanitising it into validity", () => {
    // Stripping punctuation before validating would turn these into codes.
    expect(parseInvite(new URLSearchParams("add=<script>"))).toBeNull();
    expect(parseInvite(new URLSearchParams("add=../../etc/passwd"))).toBeNull();
    expect(parseInvite(new URLSearchParams("add=A B C D E F"))).toBeNull();
  });

  it("strips punctuation a user might paste in", () => {
    expect(parseInvite(new URLSearchParams("add=ab12-cd34"))).toBe("AB12CD34");
  });
});
