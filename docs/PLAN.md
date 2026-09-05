# MJPlayNow — Product & Technical Plan

Instant-play mini-games on the web, shipped to Android as a Capacitor app.
Reference for structure and feel: free2mobi.com. Theme is deliberately different:
**vibrant gradient / candy** rather than cream pastel.

---

## 1. Product shape

A mobile-first game portal. Open a URL or the app, tap a card, play in under two
seconds. No install gate, no account gate, no loading screens over ~1s.

**Five tabs** (bottom bar, thumb-reachable):

| Tab   | Purpose                                                           |
| ----- | ----------------------------------------------------------------- |
| Home  | Daily puzzle hero, quick-play grid, "what's new", mood categories |
| Games | Full catalogue, filter by category (Puzzle / Arcade / Board)      |
| Daily | Today's word puzzle + streak calendar                             |
| Ranks | Global, friends, and per-game leaderboards                        |
| Me    | Profile, stats, achievements, settings                            |

**Launch catalogue (6 games):** 2048, Snake, Flappy-style arcade, Daily word
puzzle, Ludo (pass-and-play), Ludo (online).

### Retention loop

Daily puzzle → streak → share card → friend challenge → return. This is the
single most important mechanic; everything else is catalogue depth.

---

## 2. Architecture

```
┌────────────────────────────────────────────────────┐
│  Next.js 15 (App Router, TypeScript, Tailwind)     │
│  Static-exportable → same bundle serves web + APK   │
│  ┌──────────────┐  ┌──────────────────────────┐    │
│  │  App shell   │  │  Game SDK (host contract)│    │
│  │  nav, HUD,   │◄─┤  init/score/gameOver/    │    │
│  │  auth, theme │  │  pause · sound · haptics │    │
│  └──────────────┘  └────────┬─────────────────┘    │
│                             │                       │
│           ┌─────────────────┴──────────────┐        │
│           │ Games (self-contained modules) │        │
│           │ 2048 · Snake · Flappy · Word   │        │
│           │ Ludo (engine + UI)             │        │
│           └────────────────────────────────┘        │
└──────────────────────┬─────────────────────────────┘
                       │ HTTPS / WebSocket
        ┌──────────────┴───────────────┐
        │ Supabase                     │
        │ Postgres · Auth · Realtime   │
        │ Edge Functions (daily word,  │
        │ score validation, Ludo rooms)│
        └──────────────────────────────┘
```

**Why this stack**

- **Next.js static export** — one codebase renders the public website (SEO-indexed
  per-game landing pages via ISR on Vercel) and ships as the Android asset bundle.
  No second implementation.
- **Supabase** — Postgres, auth, and realtime in one service. Realtime channels are
  what make online Ludo cheap; rolling our own socket tier is the alternative and
  it is not worth it at this scale.
- **Capacitor** — the web app is already the product. Capacitor adds the native
  shell, hardware back button, haptics, Google sign-in, and Play Billing without a
  parallel Kotlin codebase.

### Games are modules, not iframes

Each game exports a `GameModule` implementing a small host contract. This keeps
bundle size controllable via dynamic import, lets games share the HUD/pause/sound
layer, and avoids iframe messaging complexity. Games never talk to Supabase
directly — they emit score events and the host persists them.

### Anti-cheat posture

Client scores are untrusted. Leaderboard writes go through an edge function that
enforces per-game plausibility bounds (max score, min elapsed time, rate limits)
and signs each session. This will not stop a determined attacker; it stops the
casual console-poke that otherwise ruins a public leaderboard on day one.

---

## 3. Phasing

| Phase          | Content                             | CRs           |
| -------------- | ----------------------------------- | ------------- |
| 0 — Foundation | Scaffold, design system, app shell  | CR-01 → CR-03 |
| 1 — Platform   | Auth, game SDK, leaderboards        | CR-04 → CR-06 |
| 2 — Games      | Six launch games                    | CR-07 → CR-12 |
| 3 — Retention  | Discovery, profile, sharing         | CR-13 → CR-15 |
| 4 — Android    | Capacitor shell, native, Play Store | CR-16 → CR-18 |
| 5 — Launch ops | Monetization, analytics, legal/SEO  | CR-19 → CR-21 |

Phases 2 and 3 overlap: the retention CRs only need one game live to be built.

**Critical path:** CR-01 → CR-03 → CR-05 → CR-07 → CR-06 → CR-16. Everything else
parallelises off that spine.

---

## 4. Sequencing risks

- **Ludo online (CR-12) is the single largest item.** It is roughly the cost of the
  other five games combined once you account for turn state, reconnect, and
  abandonment handling. Recommend shipping Ludo pass-and-play (CR-11) in v1 and
  online in v1.1 rather than blocking launch on it.
- **Daily word puzzle needs a server before it needs polish.** The word must be
  identical for every player and unguessable ahead of time, so the seed lives in an
  edge function, not the bundle.
- **Play Store review** takes days, not hours, and the first submission is usually
  the one that gets rejected. Submit an internal-testing build during Phase 4, not
  after it.
- **Static export vs. dynamic routes.** Per-game SEO landing pages want server
  rendering; the APK wants static. CR-01 must set the build matrix up so both
  targets come from one config, or this becomes an expensive retrofit.

---

## 5. Definition of done for v1

- Six games playable on web and Android
- Anonymous play works with zero friction; account is optional and additive
- Daily puzzle with streaks and a shareable result card
- Global + per-game leaderboards with server-side validation
- Lighthouse mobile performance ≥ 90, time-to-first-interaction under 2s on 4G
- Signed AAB live on the Play Store internal testing track
