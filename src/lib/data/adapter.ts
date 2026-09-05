import type { PlayerStats } from "@/lib/achievements/definitions";
import type {
  DailyResult,
  LeaderboardScope,
  Profile,
  ScoreEntry,
  ScoreSubmission,
  Streak,
} from "./types";

/**
 * The single interface the app talks to. Two implementations exist: a local one
 * that keeps everything on the device, and a Supabase one.
 *
 * The local adapter is not a stub — it is the real experience for a player who
 * never signs in, which is most of them. Anything the app needs must work
 * through it, and that constraint is what keeps the product usable with zero
 * friction and zero account.
 */
export interface DataAdapter {
  readonly kind: "local" | "supabase";

  /** Never returns null: an anonymous profile is created on first call. */
  getProfile(): Promise<Profile>;
  updateProfile(
    patch: Partial<Pick<Profile, "displayName" | "avatarSeed">>,
  ): Promise<Profile>;

  submitScore(submission: ScoreSubmission): Promise<void>;
  getBestScore(gameId: string): Promise<number | null>;
  getLeaderboard(
    gameId: string,
    scope: LeaderboardScope,
    limit?: number,
  ): Promise<ScoreEntry[]>;

  getDailyResult(puzzleDate: string): Promise<DailyResult | null>;
  saveDailyResult(result: DailyResult): Promise<void>;
  getStreak(): Promise<Streak>;

  /** Called once per finished round, whatever the outcome. */
  recordPlay(gameId: string, outcome: { won: boolean }): Promise<void>;
  getStats(): Promise<PlayerStats>;
}
