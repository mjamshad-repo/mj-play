/**
 * Achievements are defined declaratively and unlocked by evaluating real
 * gameplay stats. Nothing here may be triggered by hand — an achievement that
 * can be awarded without earning it is worth nothing to the player.
 */
export type PlayerStats = {
  /** Best score per game id. */
  bests: Record<string, number>;
  /** Rounds played per game id. */
  plays: Record<string, number>;
  currentStreak: number;
  longestStreak: number;
  dailySolves: number;
  ludoWins: number;
};

export type Achievement = {
  id: string;
  title: string;
  description: string;
  /** Progress toward unlocking, 0..1. */
  progress: (stats: PlayerStats) => number;
};

const ratio = (value: number, target: number) =>
  target <= 0 ? 1 : Math.min(1, Math.max(0, value / target));

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: "first-round",
    title: "Off the mark",
    description: "Play your first round of anything.",
    progress: (s) => ratio(totalPlays(s), 1),
  },
  {
    id: "tile-512",
    title: "Halfway there",
    description: "Reach a 512 tile in 2048.",
    progress: (s) => ratio(s.bests["2048"] ?? 0, 4000),
  },
  {
    id: "tile-2048",
    title: "2048",
    description: "Make the 2048 tile.",
    progress: (s) => ratio(s.bests["2048"] ?? 0, 20000),
  },
  {
    id: "snake-200",
    title: "Long snake",
    description: "Score 200 in Snake.",
    progress: (s) => ratio(s.bests.snake ?? 0, 200),
  },
  {
    id: "flappy-25",
    title: "Steady wings",
    description: "Clear 25 pipes in one run.",
    progress: (s) => ratio(s.bests.flappy ?? 0, 25),
  },
  {
    id: "streak-7",
    title: "One week",
    description: "Solve the daily word seven days running.",
    progress: (s) => ratio(s.longestStreak, 7),
  },
  {
    id: "streak-30",
    title: "One month",
    description: "Solve the daily word thirty days running.",
    progress: (s) => ratio(s.longestStreak, 30),
  },
  {
    id: "daily-25",
    title: "Wordsmith",
    description: "Solve twenty-five daily puzzles.",
    progress: (s) => ratio(s.dailySolves, 25),
  },
  {
    id: "ludo-win",
    title: "Home first",
    description: "Win a game of Ludo.",
    progress: (s) => ratio(s.ludoWins, 1),
  },
  {
    id: "all-games",
    title: "Tried everything",
    description: "Play every game at least once.",
    progress: (s) => {
      const ids = ["2048", "snake", "flappy", "ludo"];
      const played = ids.filter((id) => (s.plays[id] ?? 0) > 0).length;
      return ratio(played, ids.length);
    },
  },
];

function totalPlays(stats: PlayerStats): number {
  return Object.values(stats.plays).reduce((sum, n) => sum + n, 0);
}

export function isUnlocked(achievement: Achievement, stats: PlayerStats): boolean {
  return achievement.progress(stats) >= 1;
}

export function unlockedCount(stats: PlayerStats): number {
  return ACHIEVEMENTS.filter((a) => isUnlocked(a, stats)).length;
}

export const emptyStats: PlayerStats = {
  bests: {},
  plays: {},
  currentStreak: 0,
  longestStreak: 0,
  dailySolves: 0,
  ludoWins: 0,
};
