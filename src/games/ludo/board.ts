/**
 * Maps the rules engine's abstract progress numbers onto the classic 15x15
 * Ludo board, so the renderer needs no geometry of its own.
 */
import { COLORS, ENTRY, HOME_PROGRESS, SAFE_CELLS, type Color } from "./rules";

export const GRID = 15;

export type Cell = { row: number; col: number };

function run(from: Cell, to: Cell): Cell[] {
  const cells: Cell[] = [];
  const dr = Math.sign(to.row - from.row);
  const dc = Math.sign(to.col - from.col);
  const steps = Math.max(Math.abs(to.row - from.row), Math.abs(to.col - from.col));
  for (let i = 0; i <= steps; i++) {
    cells.push({ row: from.row + dr * i, col: from.col + dc * i });
  }
  return cells;
}

/**
 * The 52-cell ring, walked clockwise from red's entry at (6,1). Index 0 is
 * red's entry, and 13/26/39 land exactly on green's, yellow's and blue's.
 */
export const RING: Cell[] = [
  ...run({ row: 6, col: 1 }, { row: 6, col: 5 }),
  ...run({ row: 5, col: 6 }, { row: 0, col: 6 }),
  { row: 0, col: 7 },
  ...run({ row: 0, col: 8 }, { row: 5, col: 8 }),
  ...run({ row: 6, col: 9 }, { row: 6, col: 14 }),
  { row: 7, col: 14 },
  ...run({ row: 8, col: 14 }, { row: 8, col: 9 }),
  ...run({ row: 9, col: 8 }, { row: 14, col: 8 }),
  { row: 14, col: 7 },
  ...run({ row: 14, col: 6 }, { row: 9, col: 6 }),
  ...run({ row: 8, col: 5 }, { row: 8, col: 0 }),
  { row: 7, col: 0 },
  { row: 6, col: 0 },
];

/** Six private cells per colour, ending at the centre. */
export const HOME_COLUMN: Record<Color, Cell[]> = {
  red: run({ row: 7, col: 1 }, { row: 7, col: 6 }),
  green: run({ row: 1, col: 7 }, { row: 6, col: 7 }),
  yellow: run({ row: 7, col: 13 }, { row: 7, col: 8 }),
  blue: run({ row: 13, col: 7 }, { row: 8, col: 7 }),
};

/** Four parking slots per colour, in the quadrant behind its entry. */
export const YARD_SLOTS: Record<Color, Cell[]> = {
  red: [
    { row: 2, col: 2 },
    { row: 2, col: 4 },
    { row: 4, col: 2 },
    { row: 4, col: 4 },
  ],
  green: [
    { row: 2, col: 10 },
    { row: 2, col: 12 },
    { row: 4, col: 10 },
    { row: 4, col: 12 },
  ],
  yellow: [
    { row: 10, col: 10 },
    { row: 10, col: 12 },
    { row: 12, col: 10 },
    { row: 12, col: 12 },
  ],
  blue: [
    { row: 10, col: 2 },
    { row: 10, col: 4 },
    { row: 12, col: 2 },
    { row: 12, col: 4 },
  ],
};

export const QUADRANT: Record<Color, Cell> = {
  red: { row: 0, col: 0 },
  green: { row: 0, col: 9 },
  yellow: { row: 9, col: 9 },
  blue: { row: 9, col: 0 },
};

/** Where a token sits on the board, given its colour, progress and slot index. */
export function cellFor(color: Color, progress: number, slot: number): Cell {
  if (progress < 0) return YARD_SLOTS[color][slot] ?? YARD_SLOTS[color][0]!;
  if (progress <= 51) return RING[(ENTRY[color] + progress) % RING.length]!;
  const column = HOME_COLUMN[color];
  return column[Math.min(progress - 52, column.length - 1)]!;
}

export const SAFE_RING_CELLS: Cell[] = [...SAFE_CELLS].map((index) => RING[index]!);

export function isCentre(cell: Cell): boolean {
  return cell.row === 7 && cell.col === 7;
}

export { COLORS, HOME_PROGRESS };
