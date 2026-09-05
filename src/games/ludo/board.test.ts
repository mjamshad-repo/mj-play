import { describe, expect, it } from "vitest";
import { ENTRY, RING_SIZE, SAFE_CELLS, type Color } from "./rules";
import { cellFor, COLORS, GRID, HOME_COLUMN, RING, YARD_SLOTS } from "./board";

const key = (c: { row: number; col: number }) => `${c.row},${c.col}`;

describe("ring", () => {
  it("has exactly 52 cells", () => {
    expect(RING).toHaveLength(RING_SIZE);
  });

  it("never repeats a cell", () => {
    expect(new Set(RING.map(key)).size).toBe(RING_SIZE);
  });

  it("stays inside the 15x15 board", () => {
    for (const cell of RING) {
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(GRID);
      expect(cell.col).toBeLessThan(GRID);
    }
  });

  it("is a closed loop of adjacent cells", () => {
    for (let i = 0; i < RING.length; i++) {
      const a = RING[i]!;
      const b = RING[(i + 1) % RING.length]!;
      const chebyshev = Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col));
      expect(chebyshev).toBe(1);
    }
  });

  it("turns diagonally at exactly the four cross corners", () => {
    // A real Ludo board's corner square is blank rather than track, so the path
    // steps diagonally there. Anywhere else a diagonal would be a mapping bug.
    const diagonals = RING.filter((a, i) => {
      const b = RING[(i + 1) % RING.length]!;
      return a.row !== b.row && a.col !== b.col;
    });
    expect(diagonals).toHaveLength(4);
  });
});

describe("entries", () => {
  it("places each colour's entry on the ring index the rules use", () => {
    const expected: Record<Color, string> = {
      red: "6,1",
      green: "1,8",
      yellow: "8,13",
      blue: "13,6",
    };
    for (const color of COLORS) {
      expect(key(RING[ENTRY[color]]!)).toBe(expected[color]);
    }
  });

  it("puts a token on its own entry square when it leaves the yard", () => {
    for (const color of COLORS) {
      expect(key(cellFor(color, 0, 0))).toBe(key(RING[ENTRY[color]]!));
    }
  });
});

describe("safe cells", () => {
  it("marks the four entries and four stars, all distinct", () => {
    const cells = [...SAFE_CELLS].map((i) => key(RING[i]!));
    expect(new Set(cells).size).toBe(8);
  });
});

describe("home columns", () => {
  it("is entered from the ring cell immediately before each colour's entry", () => {
    // progress 51 is the last ring cell; progress 52 is home column index 0, so
    // those two cells must touch or a token would teleport on the way in.
    for (const color of COLORS) {
      const last = RING[(ENTRY[color] + 51) % RING_SIZE]!;
      const first = HOME_COLUMN[color][0]!;
      const chebyshev = Math.max(
        Math.abs(last.row - first.row),
        Math.abs(last.col - first.col),
      );
      expect(chebyshev).toBe(1);
    }
  });

  it("gives each colour six private cells ending at the centre", () => {
    for (const color of COLORS) {
      const column = HOME_COLUMN[color];
      expect(column).toHaveLength(6);
      const last = column[5]!;
      // The final cell abuts the centre of the board.
      expect(Math.abs(last.row - 7) + Math.abs(last.col - 7)).toBeLessThanOrEqual(1);
    }
  });

  it("never overlaps another colour's home column", () => {
    const all = COLORS.flatMap((c) => HOME_COLUMN[c].map(key));
    expect(new Set(all).size).toBe(all.length);
  });

  it("never overlaps the ring", () => {
    const ring = new Set(RING.map(key));
    for (const color of COLORS) {
      for (const cell of HOME_COLUMN[color]) expect(ring.has(key(cell))).toBe(false);
    }
  });
});

describe("yards", () => {
  it("gives every colour four distinct slots", () => {
    const all = COLORS.flatMap((c) => YARD_SLOTS[c].map(key));
    expect(new Set(all).size).toBe(16);
  });

  it("keeps yards clear of the ring", () => {
    const ring = new Set(RING.map(key));
    for (const color of COLORS) {
      for (const cell of YARD_SLOTS[color]) expect(ring.has(key(cell))).toBe(false);
    }
  });
});

describe("cellFor", () => {
  it("walks a full lap back to the entry", () => {
    expect(key(cellFor("red", 0, 0))).toBe(key(RING[ENTRY.red]!));
    expect(key(cellFor("red", 51, 0))).toBe(key(RING[(ENTRY.red + 51) % RING_SIZE]!));
  });

  it("moves into the private column past 51", () => {
    expect(key(cellFor("red", 52, 0))).toBe(key(HOME_COLUMN.red[0]!));
    expect(key(cellFor("red", 57, 0))).toBe(key(HOME_COLUMN.red[5]!));
  });

  it("parks yard tokens in their own slots", () => {
    for (let slot = 0; slot < 4; slot++) {
      expect(key(cellFor("blue", -1, slot))).toBe(key(YARD_SLOTS.blue[slot]!));
    }
  });
});
