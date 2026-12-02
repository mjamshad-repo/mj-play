# Deploying the website

The site is a Next.js app hosted on Vercel. The Android app ships the static
export of the same codebase (see [ANDROID.md](ANDROID.md)); the website uses the
server target so Supabase-backed features and real server rendering stay
available.

## First deploy

Vercel authentication is yours, not something a tool should do on your behalf:

```bash
vercel login
```

Then, from the repository root:

```bash
vercel link
```

```bash
vercel --prod
```

`vercel link` creates the project and writes `.vercel/` (gitignored). After the
first deploy, connect the GitHub repo in the Vercel dashboard so every push to
`main` deploys automatically and every PR gets a preview URL.

## Why there is no deploy token in CI

Deploying from GitHub Actions would mean storing a Vercel token as a secret.
Vercel's own GitHub integration does the same job with no long-lived token in
the repository, so the release workflow here covers only the Android AAB.

## The site URL

`src/lib/site-url.ts` resolves the canonical origin, and it matters more than it
looks: Open Graph image URLs resolve against it, and a sitemap listing a domain
that does not exist is worse than no sitemap.

| Source                          | When                                                |
| ------------------------------- | --------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`          | Set this once a custom domain is attached           |
| `VERCEL_PROJECT_PRODUCTION_URL` | Automatic — a fresh deploy is correct with no setup |
| `VERCEL_URL`                    | Preview builds advertise themselves, not production |
| `http://localhost:3000`         | Development                                         |

Three files previously defaulted to `https://mjplaynow.example`, so a deploy
without configuration would have published a sitemap and share cards pointing at
a domain nobody owns.

## Environment variables

None are required — with no backend configured the app runs entirely
on-device, which is also how the Android build behaves offline.

To enable accounts, global leaderboards and the server-graded daily word, set in
the Vercel project:

| Variable                        | Value                        |
| ------------------------------- | ---------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Supabase project URL         |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key            |
| `NEXT_PUBLIC_SITE_URL`          | Custom domain, once attached |

Ads stay off unless `NEXT_PUBLIC_ADS_ENABLED=true` (see
[MONETIZATION.md](MONETIZATION.md)).

## Caching

`sw.js` and the web manifest are served `must-revalidate`. A long-lived cached
service worker would keep serving an old shell after a deploy, which is the
classic way a PWA appears not to update. Everything under `/_next/static` is
content-hashed and cached by Vercel indefinitely.

## Custom domain

Add it in the Vercel dashboard, then set `NEXT_PUBLIC_SITE_URL` to it and
redeploy so the sitemap, canonicals and share cards all agree.

## Repository

The project lives at **`mjamshad-repo/mj-play`**, which is `origin`.

It moved there from `mjamshad-repo/mjplaynow` with full history; that older
repository still exists and is not the source of truth. Check you are pushing to
the right place with:

```bash
git remote -v
```

The product keeps the name MJPlayNow, and the Android application id stays
`com.mjplaynow.app` — changing an application id after publishing orphans the
Play Store listing, so the repository name and the app identity are deliberately
independent.

## Repository process

The branching model and required checks are described in
[CONTRIBUTING.md](../CONTRIBUTING.md). The GitHub settings that enforce them
live in `scripts/setup-github.sh` rather than only in the dashboard, so they can
be reviewed in a diff and re-applied:

```bash
gh auth login
```

```bash
npm run setup:github
```

Two settings are deliberately permissive while this is a solo project, and both
should change when a second person joins:

- **Required approvals is 0.** GitHub does not let you approve your own pull
  request, so requiring one would make `main` unmergeable by its only
  maintainer. A PR is still required; it simply does not need someone else's tick.
- **`enforce_admins` is off.** Locking the only maintainer out of an emergency
  fix is a worse outcome than the risk it removes.

Everything else is strict: no direct pushes to `main`, no force pushes, no
branch deletion, linear history, conversations resolved, and all CI checks green
and up to date before a merge.
