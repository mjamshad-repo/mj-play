import { describe, expect, it } from "vitest";
import {
  allCards,
  byCategory,
  CATEGORY_LABEL,
  quickPlay,
  toCard,
  WHATS_NEW,
} from "./catalogue";
import { GAMES } from "./registry";

describe("catalogue", () => {
  it("exposes a card for every registered game", () => {
    expect(allCards()).toHaveLength(GAMES.length);
  });

  it("produces only serialisable fields", () => {
    for (const card of allCards()) {
      // A function anywhere in here would break the server/client boundary.
      expect(JSON.parse(JSON.stringify(card))).toEqual(card);
    }
  });

  it("marks which games are ranked", () => {
    const ludo = toCard("ludo");
    const snake = toCard("snake");
    expect(ludo?.ranked).toBe(false);
    expect(snake?.ranked).toBe(true);
  });

  it("returns null for an unknown id", () => {
    expect(toCard("chess")).toBeNull();
  });

  it("labels every category a game actually uses", () => {
    for (const card of allCards()) {
      expect(CATEGORY_LABEL[card.category]).toBeTruthy();
    }
  });

  it("groups by category without losing any game", () => {
    const cards = allCards();
    const grouped = (["puzzle", "arcade", "board"] as const).flatMap((c) =>
      byCategory(cards, c),
    );
    expect(grouped).toHaveLength(cards.length);
  });

  it("keeps long games out of quick play", () => {
    const cards = allCards();
    const quick = quickPlay(cards);
    expect(quick.every((c) => c.typicalSeconds <= 300)).toBe(true);
    // Ludo is a fifteen-minute game and must not be offered as a quick round.
    expect(quick.map((c) => c.id)).not.toContain("ludo");
  });

  it("has release notes with real dates", () => {
    for (const entry of WHATS_NEW) {
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.title.length).toBeGreaterThan(0);
    }
  });
});
