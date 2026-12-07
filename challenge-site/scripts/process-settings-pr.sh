#!/usr/bin/env bash
# Passed ballot questions change the process settings, with no hand edit (owner, 7 Dec 2026: fully automatic).
#
#   bash challenge-site/scripts/process-settings-pr.sh <ballot-slug>
#
# Run by box2's ballot close-out right after it publishes a ballot. In a throwaway worktree of origin/staging it runs
# scripts/apply-process-settings.mjs apply --write against the published results, and when a setting changed:
# adds a changelog entry, runs the settings tests, commits, pushes auto/process-settings-<slug>, opens a PR into
# staging and merges it once its checks (if any) are green. The release to main then carries it to production like any
# other content change. Prints one JSON line for the caller's email to the owner:
#   {"slug":..., "status":"unchanged|merged|pr_open|failed", "changes":[...], "pr":"<url>", "error":...}
# Never pushes main or staging directly. Exit 0 unless something failed (then status "failed" and exit 1).
#
# Env: DP_REPO (a clone of shiftshapr/desirable-properties that is NOT a deploy copy; default ~/dp-settings-clone,
#      cloned on first use), GH_TOKEN or a logged-in `gh`, DP_SITE_URL (default https://desirableproperties.org),
#      CHECKS_WAIT_SECONDS (default 900).
set -euo pipefail

SLUG="${1:?ballot slug}"
REPO_SLUG="shiftshapr/desirable-properties"
DP_REPO="${DP_REPO:-$HOME/dp-settings-clone}"
SITE="${DP_SITE_URL:-https://desirableproperties.org}"
WAIT="${CHECKS_WAIT_SECONDS:-900}"
BRANCH="auto/process-settings-${SLUG}"

fail() { printf '{"slug":"%s","status":"failed","error":%s}\n' "$SLUG" "$(printf '%s' "$1" | python3 -c 'import json,sys;print(json.dumps(sys.stdin.read()))')"; exit 1; }

[ -d "$DP_REPO/.git" ] || git clone -q "https://github.com/${REPO_SLUG}.git" "$DP_REPO" || fail "clone failed"
case "$DP_REPO" in *gov-hub-dev*|*gov-hub-prod*|*pull-deploy-src*|*desirable-properties-prod*) fail "refusing a deploy copy: $DP_REPO";; esac

cd "$DP_REPO"
git fetch -q origin staging || fail "fetch staging failed"
WT="$(mktemp -d)"
trap 'git -C "$DP_REPO" worktree remove --force "$WT" >/dev/null 2>&1 || true' EXIT
git worktree add -q --detach "$WT" origin/staging || fail "worktree failed"
cd "$WT/challenge-site"

NODE=(node --experimental-strip-types --no-warnings --import ./scripts/ts-alias-hooks.mjs)
OUT="$("${NODE[@]}" scripts/apply-process-settings.mjs apply --slug "$SLUG" --url "$SITE" --write)" || fail "apply failed: $OUT"
WROTE="$(printf '%s' "$OUT" | python3 -c 'import json,sys;print(json.load(sys.stdin)["wrote"])')"
CHANGES="$(printf '%s' "$OUT" | python3 -c 'import json,sys;print(json.dumps(json.load(sys.stdin)["changes"]))')"
if [ "$WROTE" != "True" ]; then
  printf '{"slug":"%s","status":"unchanged","changes":%s}\n' "$SLUG" "$CHANGES"
  exit 0
fi

# Changelog entry (release PRs to main need one when challenge-site/src changes).
python3 - "$SLUG" "$OUT" <<'PY'
import json, sys, datetime
slug, out = sys.argv[1], json.loads(sys.argv[2])
texts = [c["text"] for c in out["changes"] if not c.get("needsBuild") and not c.get("unchanged")]
path = "../changelog.json"
doc = json.load(open(path))
eid = f"process-settings-{slug}"
if not any(e.get("id") == eid for e in doc["entries"]):
    doc["entries"].insert(0, {"id": eid, "date": datetime.date.today().isoformat(), "status": "open",
        "title": f"Process settings changed by the {slug} ballot",
        "summary": " ".join(texts) or "Process settings updated from a published ballot."})
    open(path, "w").write(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")
PY

"${NODE[@]}" --test scripts/process-settings.test.mjs >/tmp/process-settings-test.log 2>&1 || fail "settings tests failed after apply; see /tmp/process-settings-test.log"
"${NODE[@]}" scripts/apply-process-settings.mjs check >/dev/null || fail "settings check failed after apply"

cd "$WT"
git checkout -q -B "$BRANCH"
git add challenge-site/src/data/process-settings.json changelog.json
git -c user.name="dp-process-settings" -c user.email="noreply@desirableproperties.org" \
  commit -q -m "Process settings from the ${SLUG} ballot" -m "$(printf '%s' "$OUT" | python3 -c 'import json,sys;print("\n".join(c["text"] for c in json.load(sys.stdin)["changes"]))')"
git push -q -f origin "$BRANCH" || fail "push failed"
SHA="$(git rev-parse HEAD)"

BODY="$(printf '%s' "$OUT" | python3 -c '
import json,sys
o=json.load(sys.stdin)
print("Automatic: the published results of ballot `%s` decided these process settings (scripts/apply-process-settings.mjs).\n" % o["slug"])
for c in o["changes"]: print("- " + c["text"])
print("\nEach new value applies to sessions and ballots that start after %s; ones already under way keep theirs." % o["at"])')"
PR_JSON="$(gh api "repos/${REPO_SLUG}/pulls" -f title="Process settings from the ${SLUG} ballot" -f head="$BRANCH" -f base=staging -f body="$BODY" 2>&1)" \
  || PR_JSON="$(gh api "repos/${REPO_SLUG}/pulls?head=shiftshapr:${BRANCH}&base=staging&state=open" --jq '.[0]' 2>&1)" \
  || fail "PR create failed: $PR_JSON"
PR_NUM="$(printf '%s' "$PR_JSON" | python3 -c 'import json,sys;print(json.load(sys.stdin)["number"])')" || fail "no PR number: $PR_JSON"
PR_URL="https://github.com/${REPO_SLUG}/pull/${PR_NUM}"

# Wait for the PR's checks (PRs into staging usually have none); merge once none is pending and none failed.
deadline=$(( $(date +%s) + WAIT ))
while :; do
  STATE="$(gh api "repos/${REPO_SLUG}/commits/${SHA}/check-runs?per_page=100" --jq '[.check_runs[] | select(.app.slug != "claude")] |
    if any(.status != "completed") then "pending"
    elif any(.conclusion as $c | ["success","neutral","skipped"] | index($c) | not) then "failed"
    else "green" end')"
  [ "$STATE" = "green" ] && break
  [ "$STATE" = "failed" ] && { printf '{"slug":"%s","status":"pr_open","changes":%s,"pr":"%s","error":"checks failed"}\n' "$SLUG" "$CHANGES" "$PR_URL"; exit 1; }
  [ "$(date +%s)" -ge "$deadline" ] && { printf '{"slug":"%s","status":"pr_open","changes":%s,"pr":"%s","error":"checks still pending"}\n' "$SLUG" "$CHANGES" "$PR_URL"; exit 1; }
  sleep 30
done

gh api -X PUT "repos/${REPO_SLUG}/pulls/${PR_NUM}/merge" -f merge_method=merge >/dev/null 2>&1 \
  || { printf '{"slug":"%s","status":"pr_open","changes":%s,"pr":"%s","error":"merge refused"}\n' "$SLUG" "$CHANGES" "$PR_URL"; exit 1; }
printf '{"slug":"%s","status":"merged","changes":%s,"pr":"%s"}\n' "$SLUG" "$CHANGES" "$PR_URL"
