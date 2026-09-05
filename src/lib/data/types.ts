export type Profile = {
  id: string;
  displayName: string;
  avatarSeed: string;
  isAnonymous: boolean;
  friendCode: string;
};

export type ScoreEntry = {
  id: string;
  profileId: string;
  displayName: string;
  gameId: string;
  score: number;
  durationMs: number;
  createdAt: string;
};

export type ScoreSubmission = {
  gameId: string;
  score: number;
  durationMs: number;
  /** Seed and inputs, when the game supports re-simulation (CR-09). */
  replay?: Record<string, string | number | boolean>;
};

export type LeaderboardScope = "global" | "friends";

export type DailyResult = {
  puzzleDate: string;
  guesses: number;
  solved: boolean;
  pattern: string;
};

export type Streak = {
  currentStreak: number;
  longestStreak: number;
  lastPlayedOn: string | null;
};
