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

## Status

CR-01 (scaffold and tooling) complete. Design tokens land in CR-02, the app
shell and bottom tab bar in CR-03.
