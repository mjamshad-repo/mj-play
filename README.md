# MJPlayNow

Instant-play mini-games on the web and Android, from one codebase.

- **Plan:** [`docs/PLAN.md`](docs/PLAN.md)
- **Change requests:** [`docs/crs/README.md`](docs/crs/README.md)

## Getting started

```bash
npm install
npm run dev
```

## Build targets

This project builds two artifacts from one config (see `next.config.ts`):

| Command                | Output   | Used for                                        |
| ---------------------- | -------- | ----------------------------------------------- |
| `npm run build:web`    | `.next/` | The website — SEO landing pages, dynamic routes |
| `npm run build:static` | `out/`   | The Capacitor Android asset bundle (CR-16)      |

The static export has no server runtime, so anything relying on route handlers,
image optimization, or ISR must branch on `getBuildTarget()` in
`src/lib/build-target.ts`. CI builds both targets on every PR so the Android
bundle cannot silently drift from the website.

## Checks

```bash
npm run typecheck && npm run lint && npm test && npm run test:e2e
```

## What's here

Six games — 2048, Snake, a flappy-style arcade run, Ludo (local and online),
and a daily word puzzle — plus leaderboards, streaks, achievements, sharing and
a Capacitor Android shell.

## Status

All 21 CRs in [`docs/crs/README.md`](docs/crs/README.md) are implemented.

Three things are configured but unexercised, because they need accounts and
tooling that do not exist in this checkout:

| Area                 | What is missing                                       |
| -------------------- | ----------------------------------------------------- |
| Supabase backend     | No project, so only the on-device data path is tested |
| Android build        | No Android SDK, so no APK or AAB has been produced    |
| AdMob / Play Billing | No accounts, so both correctly report `unavailable`   |

The app is fully playable without any of them: with no backend configured it
runs entirely on-device, which is also how the Android build behaves offline.

## Docs

- [Plan](docs/PLAN.md) and [change requests](docs/crs/README.md)
- [Android](docs/ANDROID.md) · [Play Store](docs/PLAY_STORE.md)
- [Online Ludo](docs/LUDO_ONLINE.md) · [Monetization](docs/MONETIZATION.md)
