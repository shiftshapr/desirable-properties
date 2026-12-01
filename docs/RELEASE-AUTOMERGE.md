# Release auto-merge (data-only releases)

Release PRs (`release/<stamp>` → `main`) that change **only data** merge themselves once CI and the staging deploy
are green. Everything else still waits for the owner, exactly as before. Workflow:
`.github/workflows/release-automerge.yml`; policy: `.github/release-automerge.json`; logic and its tests:
`scripts/release_automerge.py`, `scripts/test_release_automerge.py`.

## When a release merges by itself

All of these, checked on the release PR's head commit:

| Check | Why |
|---|---|
| Head is `release/<stamp>` in this repo, base is `main`, not a draft, no `hold` / `no-automerge` label | Never `staging` as a head (estate rule), never a fork |
| Every file is added or modified, matches `allow_paths` and no `deny_paths` | Data only: `changelog.json`, `challenge-site/src/data/**/*.json` and `*.md`, `challenge-site/src/data/sessions/*.ts`, `challenge-site/scripts/*.test.mjs` |
| Every check run finished success, neutral or skipped, and at least one ran | "Never merge while CI is red" |
| `staging/desirableproperties-staging` and `staging/desirableproperties-book-staging` are success, no other status pending or failed | Staging built and served this exact commit (CI here does not build the site; the staging deploy does) |
| `main` has no commit the release lacks | The merge commit then has the same files staging deployed, so box #1's staging gate passes |
| GitHub says mergeable | |

It merges with "Create a merge commit", pinned to the head sha it checked, and comments on the PR. Production then
follows through box #1 pull-deploy as usual. Removals, renames, deps, `.env*`, `.github/**`, migrations and any code
outside the allow-list keep the owner's merge.

A release is the whole `staging` tip. If code is waiting in `staging`, the release is not data-only and waits for the
owner, data and all.

## Triggers

A PR into `main` being opened or updated, a `staging/*` status turning success, a CI workflow finishing, a quarter-hourly
schedule as a fallback, and a manual run (Actions → Release auto-merge → Run workflow; dry run by default).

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

## Changing what counts as data

Edit `allow_paths` / `deny_paths` in `.github/release-automerge.json` in a PR the owner merges. The workflow always runs
the policy and script from `main`, so a release PR cannot loosen its own check.
