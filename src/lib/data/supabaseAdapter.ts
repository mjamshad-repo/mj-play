import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyStats, type PlayerStats } from "@/lib/achievements/definitions";
import type { DataAdapter } from "./adapter";
import { exportLocalData } from "./localAdapter";
import { streakAsOf, todayKey } from "./streak";
import type {
  DailyResult,
  LeaderboardScope,
  Profile,
  ScoreEntry,
  ScoreSubmission,
  Streak,
} from "./types";

type ProfileRow = {
  id: string;
  display_name: string;
  avatar_seed: string;
  is_anonymous: boolean;
  friend_code: string;
};

function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    displayName: row.display_name,
    avatarSeed: row.avatar_seed,
    isAnonymous: row.is_anonymous,
    friendCode: row.friend_code,
  };
}

/**
 * Supabase implementation of the same interface.
 *
 * Two things are deliberately not done here. Scores are posted to a validating
 * edge function rather than inserted directly — the table has no client insert
 * policy, so a fabricated score cannot reach it. And the daily answer is never
 * fetched; only the guess result is stored, because a client that can read the
 * answer has no puzzle left to solve.
 */
export function createSupabaseAdapter(client: SupabaseClient): DataAdapter {
  async function requireSession() {
    const { data } = await client.auth.getSession();
    if (data.session) return data.session;
    // Anonymous-first: a player gets a real row without ever seeing a sign-in
    // screen, and can attach an identity later without losing anything.
    const { data: created, error } = await client.auth.signInAnonymously();
    if (error || !created.session) throw new Error("Could not start a session");
    return created.session;
  }

  async function loadProfile(): Promise<Profile> {
    const session = await requireSession();
    const { data } = await client
      .from("profiles")
      .select("id, display_name, avatar_seed, is_anonymous, friend_code")
      .eq("id", session.user.id)
      .maybeSingle<ProfileRow>();

    if (data) return toProfile(data);

    // First sight of this user: seed the profile from whatever they built up
    // anonymously on this device.
    const local = exportLocalData();
    const { data: inserted, error } = await client
      .from("profiles")
      .insert({
        id: session.user.id,
        display_name: local.profile?.displayName ?? "Player",
        avatar_seed: local.profile?.avatarSeed ?? "",
        is_anonymous: session.user.is_anonymous ?? true,
      })
      .select("id, display_name, avatar_seed, is_anonymous, friend_code")
      .single<ProfileRow>();

    if (error || !inserted) throw new Error("Could not create a profile");
    return toProfile(inserted);
  }

  return {
    kind: "supabase",

    getProfile: loadProfile,

    async updateProfile(patch) {
      const profile = await loadProfile();
      const { data, error } = await client
        .from("profiles")
        .update({
          ...(patch.displayName !== undefined ? { display_name: patch.displayName } : {}),
          ...(patch.avatarSeed !== undefined ? { avatar_seed: patch.avatarSeed } : {}),
        })
        .eq("id", profile.id)
        .select("id, display_name, avatar_seed, is_anonymous, friend_code")
        .single<ProfileRow>();
      if (error || !data) throw new Error("Could not update the profile");
      return toProfile(data);
    },

    async submitScore(submission: ScoreSubmission) {
      await requireSession();
      // Goes through the validator, never straight to the table.
      const { error } = await client.functions.invoke("submit-score", {
        body: submission,
      });
      if (error) throw new Error("Could not save that score");
    },

    async getBestScore(gameId: string) {
      const profile = await loadProfile();
      const { data } = await client
        .from("scores")
        .select("score")
        .eq("profile_id", profile.id)
        .eq("game_id", gameId)
        .order("score", { ascending: false })
        .limit(1)
        .maybeSingle<{ score: number }>();
      return data?.score ?? null;
    },

    async getLeaderboard(gameId: string, scope: LeaderboardScope, limit = 20) {
      const profile = await loadProfile();

      let friendIds: string[] | null = null;
      if (scope === "friends") {
        const { data } = await client
          .from("friendships")
          .select("friend_id")
          .eq("profile_id", profile.id);
        friendIds = [...(data ?? []).map((r) => r.friend_id), profile.id];
      }

      let query = client
        .from("scores")
        .select(
          "id, profile_id, game_id, score, duration_ms, created_at, profiles(display_name)",
        )
        .eq("game_id", gameId)
        .order("score", { ascending: false })
        .limit(limit);

      if (friendIds) query = query.in("profile_id", friendIds);

      const { data } = await query;
      return (data ?? []).map((row): ScoreEntry => ({
        id: String(row.id),
        profileId: String(row.profile_id),
        displayName:
          (row.profiles as { display_name?: string } | null)?.display_name ?? "Player",
        gameId: String(row.game_id),
        score: Number(row.score),
        durationMs: Number(row.duration_ms),
        createdAt: String(row.created_at),
      }));
    },

    async getDailyResult(puzzleDate: string) {
      const profile = await loadProfile();
      const { data } = await client
        .from("daily_results")
        .select("puzzle_date, guesses, solved, pattern")
        .eq("profile_id", profile.id)
        .eq("puzzle_date", puzzleDate)
        .maybeSingle<{
          puzzle_date: string;
          guesses: number;
          solved: boolean;
          pattern: string;
        }>();
      return data
        ? {
            puzzleDate: data.puzzle_date,
            guesses: data.guesses,
            solved: data.solved,
            pattern: data.pattern,
          }
        : null;
    },

    async saveDailyResult(result: DailyResult) {
      const profile = await loadProfile();
      await client.from("daily_results").upsert({
        profile_id: profile.id,
        puzzle_date: result.puzzleDate,
        guesses: result.guesses,
        solved: result.solved,
        pattern: result.pattern,
      });
    },

    async getStreak(): Promise<Streak> {
      const profile = await loadProfile();
      const { data } = await client
        .from("streaks")
        .select("current_streak, longest_streak, last_played_on")
        .eq("profile_id", profile.id)
        .maybeSingle<{
          current_streak: number;
          longest_streak: number;
          last_played_on: string | null;
        }>();

      const streak: Streak = {
        currentStreak: data?.current_streak ?? 0,
        longestStreak: data?.longest_streak ?? 0,
        lastPlayedOn: data?.last_played_on ?? null,
      };
      return streakAsOf(streak, todayKey());
    },

    async recordPlay() {
      // Play counts are derived from the scores and daily_results the server
      // already holds, so there is nothing extra to write here.
    },

    async getStats(): Promise<PlayerStats> {
      const profile = await loadProfile();
      const [{ data: scores }, { data: daily }, streak] = await Promise.all([
        client.from("scores").select("game_id, score").eq("profile_id", profile.id),
        client
          .from("daily_results")
          .select("solved")
          .eq("profile_id", profile.id)
          .eq("solved", true),
        this.getStreak(),
      ]);

      const bests: Record<string, number> = {};
      const plays: Record<string, number> = {};
      for (const row of scores ?? []) {
        const id = String(row.game_id);
        bests[id] = Math.max(bests[id] ?? 0, Number(row.score));
        plays[id] = (plays[id] ?? 0) + 1;
      }

      return {
        ...emptyStats,
        bests,
        plays,
        currentStreak: streak.currentStreak,
        longestStreak: streak.longestStreak,
        dailySolves: (daily ?? []).length,
      };
    },
  };
}
