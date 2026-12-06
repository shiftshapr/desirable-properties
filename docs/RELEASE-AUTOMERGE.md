# Release auto-merge

Release PRs (`release/<stamp>` → `main`) merge themselves once CI and the staging deploy are green, unless they touch a
**held file**: dependencies, config, API routes, auth, middleware, workflows, migrations or env (owner decision,
2026-12-01). Those releases still wait for the owner, exactly as before. Workflow:
`.github/workflows/release-automerge.yml`; policy: `.github/release-automerge.json`; logic and its tests:
`scripts/release_automerge.py`, `scripts/test_release_automerge.py`.

## When a release merges by itself

All of these, checked on the release PR's head commit:

| Check | Why |
|---|---|
| Head is `release/<stamp>` in this repo, base is `main`, not a draft, no `hold` / `no-automerge` label | Never `staging` as a head (estate rule), never a fork |
| Every file matches `allow_paths` and no `deny_paths` | Allowed: `changelog.json`, `challenge-site/src/**` (pages, components, lib, data), `challenge-site/public/**`, `challenge-site/scripts/*.test.mjs`, `docs/**`, book `content/**/*.md`. Held: `package.json` / lock, `next.config.*`, `src/app/api/**`, anything named `*auth*`, `middleware.ts`, `instrumentation*.ts`, `.github/**`, migrations, `*.sql`, `.env*`, and everything outside the allow-list (deploy scripts, nginx, ecosystem configs, root `scripts/`, book viewer code) |
| Every check run finished success, neutral or skipped, and at least one ran | "Never merge while CI is red" |
| `staging/desirableproperties-staging` and `staging/desirableproperties-book-staging` are success, no other status pending or failed | Staging built and served this exact commit (CI here does not build the site; the staging deploy does) |
| `main` has no commit the release lacks | The merge commit then has the same files staging deployed, so box #1's staging gate passes |
| GitHub says mergeable | |

It merges with "Create a merge commit", pinned to the head sha it checked, and comments on the PR. Production then
follows through box #1 pull-deploy as usual.

A release is the whole `staging` tip. If a held file is waiting in `staging`, the whole release waits for the owner.
Adding an npm test script edits `package.json`, so it holds the release too: put test wiring in its own release.

Replayed over the 98 releases merged 1 Nov to 1 Dec 2026, this rule would have merged 39 by itself, and 11 of the 13
from 27 Nov to 1 Dec (the other two added a test script to `package.json`).

## Triggers

A `staging/*` status turning success, a CI workflow finishing (Editions agreement, Estate changelog, Check rail source
protection), a quarter-hourly schedule as a fallback, and a manual run (Actions → Release auto-merge → Run workflow;
dry run by default). Adding or removing the `hold` label takes effect on the next scheduled run.

There is no `pull_request_target` trigger. Until 6 Dec 2026 there was one, and every run it started ended in
`startup_failure` without running. Box #2 pull-deploy treats any failed run on a commit as failed CI, so the staging
commit behind release #488 was never deployed or given its `staging/*` statuses, and production waited until a later
commit replaced it. Don't add a PR-event trigger back without checking that it starts.

## Switching it on

1. Merge the PR that adds it, then release it to `main` (workflows that react to statuses, schedules and other
   workflows run from `main`).
2. Leave the repo variable `RELEASE_AUTOMERGE` unset (dry run): every run writes what it *would* merge, and why each
   release waits, to the job summary. Check a week of releases.
3. Set `RELEASE_AUTOMERGE=on` (Settings → Secrets and variables → Actions → Variables). `off` stops it entirely.
4. Optional but recommended: secret `RELEASE_AUTOMERGE_TOKEN`, a GitHub App or fine-grained token with Contents and
   Pull requests write on this repo. A merge made with the default `GITHUB_TOKEN` does not start the `push` workflows on
   `main` (Editions agreement, Estate changelog). If box #1 pull-deploy wants CI on the merge commit, use the token.

## Holding a release

Add the `hold` label to the release PR. Remove it to let the next run merge.

## Changing what is held

Edit `allow_paths` / `deny_paths` in `.github/release-automerge.json` in a PR the owner merges. The workflow always runs
the policy and script from `main`, so a release PR cannot loosen its own check.
