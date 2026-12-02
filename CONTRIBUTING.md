# Contributing

The project follows **GitHub Flow**: `main` is always deployable, and every
change reaches it through a reviewed pull request.

## The loop

```bash
git switch main && git pull
```

```bash
git switch -c feat/leaderboard-filters
```

Work, committing as you go, then:

```bash
git push -u origin HEAD
```

```bash
gh pr create --fill
```

CI runs on the PR. When it is green and the review is approved, squash-merge it.
Vercel builds a preview for every PR, so a reviewer can play the change rather
than only read it.

## Branch names

`<type>/<short-description>`, lowercase and hyphenated.

| Prefix      | For                                  |
| ----------- | ------------------------------------ |
| `feat/`     | A new feature or game                |
| `fix/`      | A bug fix                            |
| `chore/`    | Tooling, dependencies, CI, docs-only |
| `refactor/` | Behaviour-preserving restructuring   |

## Commit messages

A short imperative subject under ~72 characters, then a blank line, then _why_
the change is being made. The diff already says what changed; the message
should say what it was for and anything a future reader would otherwise have to
rediscover.

Good subjects:

```
Reject a stale ply so a replayed move cannot apply twice
Fix tile labels failing contrast on the tangerine gradient
```

Commits are squashed on merge, so the PR title becomes the commit on `main`.
Give the PR the subject you want in the history.

## What must pass

Every check in `.github/workflows/ci.yml` is required:

| Check                               | Why it exists                                                                                                                           |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `format:check`, `lint`, `typecheck` | Mechanical consistency                                                                                                                  |
| `sync:edge:check`                   | The edge function's copy of the score validator must not drift from the client's — they are the same rules, and the server copy decides |
| `android:version:check`             | Play rejects a reused `versionCode` outright                                                                                            |
| `test`                              | Unit tests                                                                                                                              |
| `build` (web + static)              | Both targets must build; the Android bundle cannot silently diverge from the website                                                    |
| `check:size`                        | Payload budget — the product promise is a game starting in under two seconds on 4G                                                      |
| `e2e`                               | Browser tests                                                                                                                           |

Run the same set locally before pushing:

```bash
npm run format:check && npm run lint && npm run typecheck && npm test
```

## Tests

A change to game rules needs tests for the rules, not just a screenshot. The
rules engines are deliberately pure so they can be tested without a canvas, and
`assertGameContract()` is the shared conformance suite every game must pass.

Please verify UI changes in a real browser. Several bugs in this codebase were
invisible to unit tests and only appeared when the page was actually driven —
a stale-state input race, a cross-tab identity collision, and sprites that read
as the wrong animal.

## Releases

Tagging `v*` builds and uploads a signed Android AAB
(see [docs/PLAY_STORE.md](docs/PLAY_STORE.md)). Bump the version with
`npm version`, then `npm run android:version` so the Gradle file agrees — CI
fails if the two have drifted.
