"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { StreakCalendar } from "@/components/StreakCalendar";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useTheme } from "@/lib/theme/ThemeProvider";
import type { ThemePreference } from "@/lib/theme/theme";
import { getDataAdapter, todayKey, type Profile } from "@/lib/data";
import { dayBefore } from "@/lib/data/streak";
import {
  ACHIEVEMENTS,
  emptyStats,
  isUnlocked,
  unlockedCount,
  type PlayerStats,
} from "@/lib/achievements/definitions";
import { allCards, type GameCard } from "@/games/catalogue";
import { buildInviteUrl, parseInvite, shareOrCopy } from "@/lib/share/links";
import {
  getPushPrefs,
  isPushSupported,
  registerForPush,
  setPushPref,
  type PushTopic,
} from "@/lib/platform/push";

const THEMES: ThemePreference[] = ["light", "system", "dark"];

export function MeClient() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<PlayerStats>(emptyStats);
  const [solved, setSolved] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const { preference, setPreference } = useTheme();
  const toast = useToast();
  const cards: GameCard[] = allCards();
  const today = todayKey();
  const params = useSearchParams();
  const invited = parseInvite(new URLSearchParams(params.toString()));
  const [pushPrefs, setPushPrefs] = useState(() => ({
    "daily-reminder": false,
    "ludo-turn": false,
  }));
  const [pushSupported, setPushSupported] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const adapter = await getDataAdapter();
      const [p, s] = await Promise.all([adapter.getProfile(), adapter.getStats()]);
      if (cancelled) return;
      setProfile(p);
      setDraftName(p.displayName);
      setStats(s);

      // Walk back five weeks so the calendar shows real history rather than a
      // single flag for "played today".
      const days: string[] = [];
      let cursor = today;
      for (let i = 0; i < 35; i++) {
        days.push(cursor);
        cursor = dayBefore(cursor);
      }
      const results = await Promise.all(days.map((d) => adapter.getDailyResult(d)));
      if (cancelled) return;
      setSolved(new Set(days.filter((_, i) => results[i]?.solved)));
      setPushPrefs(getPushPrefs());
      setPushSupported(isPushSupported());
    })();
    return () => {
      cancelled = true;
    };
  }, [today]);

  async function inviteFriend() {
    if (!profile) return;
    const url = buildInviteUrl(window.location.origin, profile.friendCode);
    const outcome = await shareOrCopy(
      `Play MJPlayNow with me — my friend code is ${profile.friendCode}.`,
      url,
    );
    if (outcome === "copied") toast("Invite link copied", "success");
  }

  async function togglePush(topic: PushTopic, enabled: boolean) {
    if (enabled) {
      // Ask only at the moment the player says they want it.
      const result = await registerForPush();
      if (result.status === "denied") {
        toast("Notifications are turned off in Android settings");
        return;
      }
      if (result.status !== "registered") {
        toast("Could not turn notifications on");
        return;
      }
    }
    setPushPrefs(setPushPref(topic, enabled));
  }

  async function saveName() {
    const name = draftName.trim();
    if (name.length === 0 || name.length > 24) {
      toast("Names are 1 to 24 characters");
      return;
    }
    const adapter = await getDataAdapter();
    setProfile(await adapter.updateProfile({ displayName: name }));
    setEditing(false);
    toast("Name updated", "success");
  }

  if (!profile) {
    return (
      <div className="flex flex-col gap-3 px-5">
        <Skeleton className="h-20" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  const ranked = cards.filter((c) => c.ranked);

  return (
    <div className="flex flex-col gap-6 px-5 pb-4">
      <Card className="flex items-center gap-3">
        <Avatar name={profile.displayName} size={52} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-display truncate text-lg font-bold">
            {profile.displayName}
          </span>
          <span className="text-ink-faint font-mono text-xs">
            Friend code {profile.friendCode}
          </span>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
          Edit
        </Button>
      </Card>

      {invited ? (
        <Card className="flex flex-col gap-2">
          <span className="font-semibold">Friend invite</span>
          <span className="text-ink-soft text-sm">
            You opened an invite from <b className="text-ink font-mono">{invited}</b>.
            Sign in to add them to your friends board.
          </span>
        </Card>
      ) : null}

      <Button
        variant="secondary"
        onClick={() => void inviteFriend()}
        data-testid="invite-friend"
      >
        Invite a friend
      </Button>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold tracking-tight">Streak</h2>
        <Card className="flex flex-col gap-3">
          <div className="flex gap-6">
            <Stat label="Current" value={stats.currentStreak} />
            <Stat label="Longest" value={stats.longestStreak} />
            <Stat label="Solved" value={stats.dailySolves} />
          </div>
          <StreakCalendar solvedDates={solved} today={today} />
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold tracking-tight">Best scores</h2>
        <div className="flex flex-col gap-2">
          {ranked.map((game) => (
            <Card key={game.id} className="flex items-center justify-between py-3">
              <span className="font-semibold">{game.title}</span>
              <span className="font-display font-extrabold tabular-nums">
                {(stats.bests[game.id] ?? 0).toLocaleString()}
              </span>
            </Card>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold tracking-tight">Achievements</h2>
          <span className="text-ink-faint text-sm tabular-nums">
            {unlockedCount(stats)} / {ACHIEVEMENTS.length}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {ACHIEVEMENTS.map((achievement) => {
            const progress = achievement.progress(stats);
            const done = isUnlocked(achievement, stats);
            return (
              <Card key={achievement.id} className="flex flex-col gap-1.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{achievement.title}</span>
                  {done ? <Badge tone="success">Unlocked</Badge> : null}
                </div>
                <span className="text-ink-soft text-sm">{achievement.description}</span>
                {!done ? (
                  <div className="bg-surface-sunken h-1.5 overflow-hidden rounded-full">
                    <div
                      className="bg-brand h-full rounded-full"
                      style={{ width: `${Math.round(progress * 100)}%` }}
                    />
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold tracking-tight">Settings</h2>
        <Card className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">Theme</span>
          <div className="flex gap-1.5">
            {THEMES.map((t) => (
              <Button
                key={t}
                size="sm"
                variant={preference === t ? "primary" : "secondary"}
                onClick={() => setPreference(t)}
              >
                {t}
              </Button>
            ))}
          </div>
        </Card>
      </section>

      {pushSupported ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold tracking-tight">Notifications</h2>
          {(
            [
              ["daily-reminder", "Daily puzzle reminder"],
              ["ludo-turn", "Your turn in Ludo"],
            ] as Array<[PushTopic, string]>
          ).map(([topic, label]) => (
            <Card key={topic} className="flex items-center justify-between gap-3 py-3">
              <span className="text-sm font-semibold">{label}</span>
              <Button
                size="sm"
                variant={pushPrefs[topic] ? "primary" : "secondary"}
                aria-pressed={pushPrefs[topic]}
                onClick={() => void togglePush(topic, !pushPrefs[topic])}
              >
                {pushPrefs[topic] ? "On" : "Off"}
              </Button>
            </Card>
          ))}
        </section>
      ) : null}

      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit name">
        <input
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          maxLength={24}
          aria-label="Display name"
          className="border-line bg-surface text-ink h-12 rounded-xl border px-3 text-base"
        />
        <Button fullWidth size="lg" onClick={() => void saveName()}>
          Save
        </Button>
      </Sheet>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col">
      <span className="text-ink-faint text-xs font-semibold uppercase tracking-wider">
        {label}
      </span>
      <span className="font-display text-2xl font-extrabold tabular-nums">{value}</span>
    </div>
  );
}
