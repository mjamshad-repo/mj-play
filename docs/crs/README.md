# Change Requests

21 CRs across 6 phases. Each is scoped to be a single reviewable PR.
Sizes: **S** ≈ 1 day, **M** ≈ 2–3 days, **L** ≈ 1 week, **XL** ≈ 2+ weeks.

Legend: `→` = depends on.

---

## Phase 0 — Foundation

### CR-01 · Repo scaffold & tooling — **M**

Next.js 15 App Router + TypeScript strict, Tailwind, ESLint/Prettier, Vitest for
logic, Playwright for flows, GitHub Actions CI (typecheck, lint, test, build).
Build matrix produces both the Vercel target and the static export the Android
shell consumes.

- **Done when:** `npm run build:web` and `npm run build:static` both pass in CI on a clean checkout.
- **Watch:** get the dual-target build right here. Retrofitting it after routes exist is painful.

### CR-02 · Design system & theme — **M** → CR-01

Candy-gradient token set (purple→orange), light/dark, spacing/radius/elevation
scales, typography. Core primitives: Button, Card, Sheet, Tabs, Toast, Avatar,
Badge, Skeleton. Storybook or a `/kitchen-sink` route.

- **Done when:** every primitive renders correctly in both themes with no hardcoded colors.
- **Watch:** gradients behind text are a contrast trap. Validate WCAG AA on every accent pairing.

### CR-03 · App shell & navigation — **M** → CR-02

Bottom tab bar (Home/Games/Daily/Ranks/Me), route transitions, safe-area insets,
PWA manifest + service worker, offline fallback page.

- **Done when:** all five tabs route, installable as a PWA, works offline for the cached shell.

---

## Phase 1 — Platform

### CR-04 · Supabase schema & auth — **L** → CR-01

Tables: `profiles`, `games`, `scores`, `daily_puzzles`, `daily_results`,
`streaks`, `friendships`, `ludo_rooms`, `ludo_moves`. RLS on every table.
Anonymous-first auth with upgrade to email/Google, preserving prior scores.

- **Done when:** an anonymous user plays, scores, then signs in and keeps their history.
- **Watch:** anonymous→named migration is the piece most often skipped and most expensive to add later. Build it now.

### CR-05 · Game SDK / host contract — **L** → CR-03

The interface every game implements: `init(container, ctx)`, `pause()`,
`resume()`, `destroy()`, and events `onScore`, `onGameOver`, `onProgress`.
Shared HUD (score, pause, sound, restart), audio manager, haptics abstraction,
dynamic-import registry with per-game code splitting.

- **Done when:** a throwaway sample game plugs in with zero shell changes.
- **Watch:** this contract is load-bearing for six games. Over-fit it to 2048 and every later game fights it.

### CR-06 · Scores & leaderboards — **L** → CR-04, CR-05

Score submission edge function with plausibility validation, signed sessions, and
rate limiting. Global / friends / daily boards, per-game and all-time. Ranks tab UI.

- **Done when:** scores submit and rank correctly; a hand-crafted impossible score is rejected.

---

## Phase 2 — Games

### CR-07 · 2048 — **M** → CR-05

Grid engine, swipe + keyboard input, merge animations, undo, local best, board persistence.

- **Done when:** state survives a reload mid-game; the leaderboard receives the score.
- First game through the SDK — expect CR-05 amendments to fall out of this one.

### CR-08 · Snake — **M** → CR-05

Canvas render loop, swipe/dpad controls, speed ramp, wrap-vs-wall mode toggle.

- **Done when:** stable 60fps on a mid-range Android device.

### CR-09 · Flappy-style arcade — **M** → CR-05

Physics loop, procedural obstacles, collision, parallax background, tap input.

- **Done when:** difficulty curve tuned; a seed replays deterministically for score verification.

### CR-10 · Daily word puzzle — **L** → CR-04, CR-05

Server-seeded daily word (same for all players, not derivable client-side),
6-try board, keyboard heat states, streak tracking, countdown to next word,
shareable emoji-grid result card.

- **Done when:** two devices in different timezones get the same word on the same UTC day, and the word cannot be extracted from the bundle.
- **Watch:** timezone rollover. Pick UTC and say so in the UI.

### CR-11 · Ludo — rules engine + pass-and-play — **XL** → CR-05

Pure rules engine (dice, entry on six, captures, safe squares, home column,
win condition) with a full unit-test suite, separated from rendering. Board UI,
2–4 local players, AI bot with 2–3 difficulty levels.

- **Done when:** the engine test suite covers every rule edge case and a full 4-player game completes without an illegal state.
- **Watch:** keep the engine pure and serializable. CR-12 depends entirely on that separation.

### CR-12 · Ludo online multiplayer — **XL** → CR-11, CR-04

Room create/join by code, matchmaking queue, Supabase Realtime state sync,
server-authoritative turn validation, reconnect window, timeout/abandonment
handling with bot takeover.

- **Done when:** a player kills the app mid-turn, reopens, and rejoins the same game in the correct state.
- **Recommend deferring to v1.1.** This is the biggest item in the plan and it should not gate launch.

---

## Phase 3 — Retention

### CR-13 · Home & discovery — **M** → CR-03, one game live

Daily hero card, quick-play grid, category rails ("pick your mood"), what's-new
strip, game detail sheets.

- **Done when:** home renders from a data-driven catalogue, not hardcoded tiles.

### CR-14 · Profile, streaks, achievements — **M** → CR-04, CR-06

Me tab: stats, per-game bests, streak calendar, achievement definitions and unlock
engine, avatar and display name.

- **Done when:** achievements unlock from real gameplay events, not manual triggers.

### CR-15 · Share & challenge friends — **M** → CR-14

Result share cards (OG images), invite links, friend add by code, head-to-head
challenge on a score.

- **Done when:** a shared link opens the right game and attributes the referrer.

---

## Phase 4 — Android

### CR-16 · Capacitor Android shell — **L** → CR-03

Capacitor init, Android project, adaptive icons, splash, status/nav bar theming,
hardware back-button routing, asset caching, deep links.

- **Done when:** a debug APK installs and plays every shipped game, offline-capable.
- **Watch:** hardware back must map to in-app navigation, never to an instant app exit mid-game.

### CR-17 · Native integrations — **M** → CR-16

Haptics, native share sheet, Google sign-in via native flow, push notifications
(daily puzzle reminder, your-turn-in-Ludo), app-state pause on background.

- **Done when:** backgrounding during a game pauses it and resumes cleanly.

### CR-18 · Play Store release pipeline — **M** → CR-16

Keystore and signing (CI secrets), versioning scheme, AAB build, store listing
assets, data-safety form, internal testing track, Fastlane or GH Actions release job.

- **Done when:** a tagged commit produces a signed AAB uploaded to internal testing.
- **Watch:** submit early. First reviews commonly bounce on the data-safety form.

---

## Phase 5 — Launch ops

### CR-19 · Monetization — **M** → CR-16

AdMob interstitials between runs (frequency-capped), optional rewarded retry, and
a remove-ads IAP via Play Billing. Behind a feature flag.

- **Done when:** ads can be fully disabled by config without a rebuild.
- **Note:** free2mobi markets itself as ad-free. Decide whether that is a positioning point for us before wiring this in — it is easier to add ads later than to take them away.

### CR-20 · Analytics, errors, performance — **M** → CR-03

Privacy-respecting analytics (funnel: land → play → return), Sentry, Core Web
Vitals budgets enforced in CI, bundle-size ceiling per game chunk.

- **Done when:** CI fails on a regression past the performance budget.

### CR-21 · Legal, SEO, content pages — **S** → CR-03

About, Contact, Privacy Policy, Terms. Per-game SEO landing pages with structured
data, sitemap, OG tags.

- **Done when:** each game has an indexable landing page that deep-links into play.

---

## Status

All 21 are implemented and merged to `main`, one commit each.

Three depend on external accounts and are therefore written but unexercised:
CR-04's Supabase adapter (no project), CR-18's AAB build (no Android SDK), and
CR-19's ads and purchases (no AdMob or Play Console). Each is marked in its own
commit message and in the relevant doc.

CR-12 was recommended for deferral to v1.1 below; it was built anyway on
request. The recommendation stands as a scheduling note, not a gap.

## Suggested v1 cut

Ship **CR-01 → CR-11, CR-13 → CR-18, CR-20 → CR-21**.
Defer **CR-12** (Ludo online) to v1.1 and **CR-19** (ads) until positioning is settled.

That is 18 CRs for v1. With one developer, roughly 10–12 weeks; the Ludo engine and
the platform CRs (04/05/06) dominate the estimate.
