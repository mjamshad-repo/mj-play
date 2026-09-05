import { readKey, removeKey, writeKey } from "@/lib/platform/storage";
import type { DataAdapter } from "./adapter";
import { emptyStats, type PlayerStats } from "@/lib/achievements/definitions";
import { advanceStreak, emptyStreak, streakAsOf, todayKey } from "./streak";
import type {
  DailyResult,
  LeaderboardScope,
  Profile,
  ScoreEntry,
  ScoreSubmission,
  Streak,
} from "./types";

const KEYS = {
  profile: "mjplay.profile",
  scores: "mjplay.scores",
  daily: "mjplay.daily",
  streak: "mjplay.streak",
  plays: "mjplay.plays",
} as const;

type PlayCounts = { plays: Record<string, number>; ludoWins: number };

const emptyPlays: PlayCounts = { plays: {}, ludoWins: 0 };

const ADJECTIVES = ["Swift", "Lucky", "Sly", "Bold", "Calm", "Keen", "Wry", "Bright"];
const NOUNS = ["Otter", "Falcon", "Pixel", "Comet", "Badger", "Moth", "Tiger", "Wren"];

function randomName(): string {
  const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
  return `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
}

function randomId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${prefix}_${hex}`;
}

type StoredScore = {
  gameId: string;
  score: number;
  durationMs: number;
  createdAt: string;
};

/**
 * On-device implementation. This is the real experience for a player who never
 * signs in: their profile, best scores, daily results and streak all work, and
 * CR-04's migration path lifts exactly this data into Supabase when they do.
 *
 * Leaderboards are necessarily local-only here — there is nobody else on the
 * device — so they return the player's own attempts, best first.
 */
export function createLocalAdapter(): DataAdapter {
  function loadProfile(): Profile {
    const stored = readKey<Profile>(KEYS.profile);
    if (stored) return stored;
    const created: Profile = {
      id: randomId("local"),
      displayName: randomName(),
      avatarSeed: randomId("seed"),
      isAnonymous: true,
      friendCode: randomId("code").slice(-8).toUpperCase(),
    };
    writeKey(KEYS.profile, created);
    return created;
  }

  function loadScores(): StoredScore[] {
    return readKey<StoredScore[]>(KEYS.scores) ?? [];
  }

  return {
    kind: "local",

    async getProfile() {
      return loadProfile();
    },

    async updateProfile(patch) {
      const next = { ...loadProfile(), ...patch };
      writeKey(KEYS.profile, next);
      return next;
    },

    async submitScore(submission: ScoreSubmission) {
      const scores = loadScores();
      scores.push({
        gameId: submission.gameId,
        score: submission.score,
        durationMs: submission.durationMs,
        createdAt: new Date().toISOString(),
      });
      // Keep the file small; only the best few per game are ever shown.
      const trimmed = scores
        .sort((a, b) => b.score - a.score)
        .filter((entry, _index, all) => {
          const rank = all.filter(
            (other) => other.gameId === entry.gameId && other.score > entry.score,
          ).length;
          return rank < 25;
        });
      writeKey(KEYS.scores, trimmed);
    },

    async getBestScore(gameId: string) {
      const forGame = loadScores().filter((s) => s.gameId === gameId);
      if (forGame.length === 0) return null;
      return Math.max(...forGame.map((s) => s.score));
    },

    async getLeaderboard(gameId: string, _scope: LeaderboardScope, limit = 20) {
      const profile = loadProfile();
      return loadScores()
        .filter((s) => s.gameId === gameId)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((s, index): ScoreEntry => ({
          id: `${gameId}-${index}`,
          profileId: profile.id,
          displayName: profile.displayName,
          gameId: s.gameId,
          score: s.score,
          durationMs: s.durationMs,
          createdAt: s.createdAt,
        }));
    },

    async getDailyResult(puzzleDate: string) {
      const all = readKey<Record<string, DailyResult>>(KEYS.daily) ?? {};
      return all[puzzleDate] ?? null;
    },

    async saveDailyResult(result: DailyResult) {
      const all = readKey<Record<string, DailyResult>>(KEYS.daily) ?? {};
      all[result.puzzleDate] = result;
      writeKey(KEYS.daily, all);

      if (result.solved) {
        const current = readKey<Streak>(KEYS.streak) ?? emptyStreak;
        writeKey(KEYS.streak, advanceStreak(current, result.puzzleDate));
      }
    },

    async getStreak() {
      const stored = readKey<Streak>(KEYS.streak) ?? emptyStreak;
      return streakAsOf(stored, todayKey());
    },

    async recordPlay(gameId, outcome) {
      const counts = readKey<PlayCounts>(KEYS.plays) ?? emptyPlays;
      writeKey(KEYS.plays, {
        plays: { ...counts.plays, [gameId]: (counts.plays[gameId] ?? 0) + 1 },
        ludoWins: counts.ludoWins + (gameId === "ludo" && outcome.won ? 1 : 0),
      });
    },

    async getStats(): Promise<PlayerStats> {
      const counts = readKey<PlayCounts>(KEYS.plays) ?? emptyPlays;
      const scores = loadScores();
      const bests: Record<string, number> = {};
      for (const entry of scores) {
        bests[entry.gameId] = Math.max(bests[entry.gameId] ?? 0, entry.score);
      }
      const daily = readKey<Record<string, DailyResult>>(KEYS.daily) ?? {};
      const streak = streakAsOf(readKey<Streak>(KEYS.streak) ?? emptyStreak, todayKey());

      return {
        ...emptyStats,
        bests,
        plays: counts.plays,
        ludoWins: counts.ludoWins,
        currentStreak: streak.currentStreak,
        longestStreak: streak.longestStreak,
        dailySolves: Object.values(daily).filter((d) => d.solved).length,
      };
    },
  };
}

/** Everything the local adapter owns, for the sign-in migration in CR-04. */
export function exportLocalData() {
  return {
    profile: readKey<Profile>(KEYS.profile),
    scores: readKey<StoredScore[]>(KEYS.scores) ?? [],
    daily: readKey<Record<string, DailyResult>>(KEYS.daily) ?? {},
    streak: readKey<Streak>(KEYS.streak) ?? emptyStreak,
  };
}

export function clearLocalData(): void {
  for (const key of Object.values(KEYS)) removeKey(key);
}
