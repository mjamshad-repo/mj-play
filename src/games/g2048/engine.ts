/**
 * 2048 rules, kept pure and separate from rendering so the whole ruleset is
 * unit-testable and so a board can be serialised straight to storage.
 *
 * Tiles carry stable ids: the renderer animates by id, which is what makes a
 * merge look like two tiles sliding together rather than the grid repainting.
 */

export const SIZE = 4;
export const WINNING_VALUE = 2048;

export type Direction = "up" | "down" | "left" | "right";

export type Tile = {
  id: number;
  value: number;
  row: number;
  col: number;
  /** Set on the tile that was consumed by a merge; removed on the next spawn. */
  absorbed?: boolean;
  /** Set on the surviving tile of a merge, for a one-shot pop animation. */
  merged?: boolean;
  /** Set on a freshly spawned tile, for its appear animation. */
  spawned?: boolean;
};

export type GameState = {
  tiles: Tile[];
  score: number;
  nextId: number;
  /** Latched once 2048 appears so the win banner shows exactly once. */
  won: boolean;
};

export type MoveOutcome = {
  state: GameState;
  moved: boolean;
  gained: number;
};

export function emptyState(): GameState {
  return { tiles: [], score: 0, nextId: 1, won: false };
}

function liveTiles(state: GameState): Tile[] {
  return state.tiles.filter((t) => !t.absorbed);
}

export function occupied(state: GameState): boolean[][] {
  const grid: boolean[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => false),
  );
  for (const t of liveTiles(state)) {
    const row = grid[t.row];
    if (row) row[t.col] = true;
  }
  return grid;
}

/** Adds one tile (90% a 2, 10% a 4) to a random free cell. */
export function spawn(state: GameState, rng: () => number): GameState {
  const grid = occupied(state);
  const free: Array<{ row: number; col: number }> = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (!grid[row]![col]) free.push({ row, col });
    }
  }
  if (free.length === 0) {
    return { ...state, tiles: liveTiles(state).map(clearFlags) };
  }
  const cell = free[Math.floor(rng() * free.length)]!;
  const tile: Tile = {
    id: state.nextId,
    value: rng() < 0.9 ? 2 : 4,
    row: cell.row,
    col: cell.col,
    spawned: true,
  };
  return {
    ...state,
    tiles: [...liveTiles(state).map(clearFlags), tile],
    nextId: state.nextId + 1,
  };
}

function clearFlags(tile: Tile): Tile {
  const { id, value, row, col } = tile;
  return { id, value, row, col };
}

export function newGame(rng: () => number): GameState {
  return spawn(spawn(emptyState(), rng), rng);
}

/** Cells of one line, ordered along the direction of travel. */
function lineCoords(dir: Direction, index: number): Array<{ row: number; col: number }> {
  const forward = Array.from({ length: SIZE }, (_, i) => i);
  switch (dir) {
    case "left":
      return forward.map((col) => ({ row: index, col }));
    case "right":
      return forward.map((col) => ({ row: index, col: SIZE - 1 - col }));
    case "up":
      return forward.map((row) => ({ row, col: index }));
    case "down":
      return forward.map((row) => ({ row: SIZE - 1 - row, col: index }));
  }
}

export function move(state: GameState, dir: Direction): MoveOutcome {
  const byCell = new Map<string, Tile>();
  for (const t of liveTiles(state)) byCell.set(`${t.row},${t.col}`, t);

  const next: Tile[] = [];
  let moved = false;
  let gained = 0;
  let won = state.won;

  for (let index = 0; index < SIZE; index++) {
    const coords = lineCoords(dir, index);
    const line = coords
      .map((c) => byCell.get(`${c.row},${c.col}`))
      .filter((t): t is Tile => Boolean(t));

    let target = 0;
    let i = 0;
    while (i < line.length) {
      const tile = line[i]!;
      const partner = line[i + 1];
      const slot = coords[target]!;

      // A tile may take part in at most one merge per move: consuming both
      // entries here is what prevents 4-4-4-4 collapsing straight to 16.
      if (partner && partner.value === tile.value) {
        const value = tile.value * 2;
        next.push({ ...tile, row: slot.row, col: slot.col, value, merged: true });
        next.push({ ...partner, row: slot.row, col: slot.col, absorbed: true });
        gained += value;
        if (value >= WINNING_VALUE) won = true;
        moved = true;
        i += 2;
      } else {
        if (tile.row !== slot.row || tile.col !== slot.col) moved = true;
        next.push({ ...tile, row: slot.row, col: slot.col });
        i += 1;
      }
      target += 1;
    }
  }

  return {
    moved,
    gained,
    state: moved ? { ...state, tiles: next, score: state.score + gained, won } : state,
  };
}

/** True while any move would change the board. */
export function canMove(state: GameState): boolean {
  const tiles = liveTiles(state);
  if (tiles.length < SIZE * SIZE) return true;
  const grid: number[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => 0),
  );
  for (const t of tiles) grid[t.row]![t.col] = t.value;
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const value = grid[row]![col]!;
      if (col + 1 < SIZE && grid[row]![col + 1] === value) return true;
      if (row + 1 < SIZE && grid[row + 1]![col] === value) return true;
    }
  }
  return false;
}

export function isSerialisedState(value: unknown): value is GameState {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Partial<GameState>;
  return (
    Array.isArray(s.tiles) &&
    typeof s.score === "number" &&
    typeof s.nextId === "number" &&
    typeof s.won === "boolean" &&
    s.tiles.every(
      (t) =>
        typeof t?.id === "number" &&
        typeof t?.value === "number" &&
        typeof t?.row === "number" &&
        typeof t?.col === "number",
    )
  );
}
