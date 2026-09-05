import { describe, expect, it } from "vitest";
import { ANSWERS, isAcceptedWord, offlineAnswerFor } from "./words";
import { WORD_LENGTH } from "./scoring";
import { dayBefore } from "@/lib/data/streak";

describe("word lists", () => {
  it("has answers that are all the right length and lowercase", () => {
    for (const word of ANSWERS) {
      expect(word).toHaveLength(WORD_LENGTH);
      expect(word).toBe(word.toLowerCase());
      expect(word).toMatch(/^[a-z]+$/);
    }
  });

  it("has no duplicate answers", () => {
    expect(new Set(ANSWERS).size).toBe(ANSWERS.length);
  });

  it("accepts every answer as a guess", () => {
    for (const word of ANSWERS) expect(isAcceptedWord(word)).toBe(true);
  });

  it("rejects a non-word", () => {
    expect(isAcceptedWord("zzzzz")).toBe(false);
  });

  it("accepts guesses regardless of case", () => {
    expect(isAcceptedWord("CRANE")).toBe(true);
  });
});

describe("offlineAnswerFor", () => {
  it("gives the same word for the same date", () => {
    expect(offlineAnswerFor("2026-09-06")).toBe(offlineAnswerFor("2026-09-06"));
  });

  it("always returns a word from the answer pool", () => {
    let date = "2027-12-31";
    for (let i = 0; i < 400; i++) {
      expect(ANSWERS).toContain(offlineAnswerFor(date));
      date = dayBefore(date);
    }
  });

  it("changes between consecutive days far more often than not", () => {
    let date = "2027-12-31";
    let changes = 0;
    for (let i = 0; i < 200; i++) {
      const previous = dayBefore(date);
      if (offlineAnswerFor(date) !== offlineAnswerFor(previous)) changes += 1;
      date = previous;
    }
    expect(changes).toBeGreaterThan(180);
  });
});
