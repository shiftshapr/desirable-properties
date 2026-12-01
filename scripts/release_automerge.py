#!/usr/bin/env python3
"""Merge release PRs (release/<stamp> -> main) that touch no held file, once CI and staging are green.

Policy: .github/release-automerge.json. Doc: docs/RELEASE-AUTOMERGE.md.

A release PR merges only when every one of these holds; otherwise it waits for the owner:
  * head is a release/<stamp> branch in this repo (never `staging`), base is main, not a draft, no hold label;
  * every changed file has an allowed status, matches allow_paths and no deny_paths (pages, components
    and data yes; deps, config, API routes, auth, middleware, workflows, migrations, env no);
  * every check run on the head commit has finished as success, neutral or skipped (at least one ran);
  * every required staging deploy status (staging/<site>) is success on the head commit, and no other status
    on it is pending or failed;
  * the head already contains main, so the merge commit has exactly the files staging deployed;
  * GitHub reports the PR mergeable.

It merges with "Create a merge commit" and pins the head sha, so a push after the check cannot slip in.

Mode (env RELEASE_AUTOMERGE): "on" merges; "dry-run" (default) and anything else only reports; "off" does nothing.
Env: GITHUB_TOKEN, GITHUB_REPOSITORY, optional PR_NUMBER (only that PR), GITHUB_STEP_SUMMARY.
Uses only the standard library.
"""
from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POLICY_FILE = ROOT / ".github" / "release-automerge.json"
SELF_CHECK_NAMES = {"release-automerge"}
OK_CONCLUSIONS = {"success", "neutral", "skipped"}


# ---------- policy ----------

def glob_to_regex(pattern: str) -> re.Pattern[str]:
    """Path glob: `**/` matches any number of directories (including none), `**` anything, `*` and `?` stay in one segment."""
    out = []
    i = 0
    while i < len(pattern):
        if pattern.startswith("**/", i):
            out.append("(?:[^/]+/)*")
            i += 3
        elif pattern.startswith("**", i):
            out.append(".*")
            i += 2
        elif pattern[i] == "*":
            out.append("[^/]*")
            i += 1
        elif pattern[i] == "?":
            out.append("[^/]")
            i += 1
        else:
            out.append(re.escape(pattern[i]))
            i += 1
    return re.compile("^" + "".join(out) + "$")


def load_policy(path: Path = POLICY_FILE) -> dict:
    policy = json.loads(path.read_text())
    policy["_allow"] = [glob_to_regex(p) for p in policy["allow_paths"]]
    policy["_deny"] = [glob_to_regex(p) for p in policy.get("deny_paths", [])]
    return policy


def file_reason(f: dict, policy: dict) -> str | None:
    """Why this changed file needs the owner, or None when the policy allows it."""
    name = f["filename"]
    names = [name] + ([f["previous_filename"]] if f.get("previous_filename") else [])
    if f.get("status") not in policy.get("allowed_file_statuses", ["added", "modified"]):
        return f"{name}: {f.get('status')}"
    for n in names:
        if any(rx.match(n) for rx in policy["_deny"]):
            return f"{n}: held path"
        if not any(rx.match(n) for rx in policy["_allow"]):
            return f"{n}: outside allow_paths"
    return None


def evaluate(pr: dict, files: list[dict], check_runs: list[dict], statuses: list[dict],
             main_behind_by: int, policy: dict, repo: str) -> list[str]:
    """Reasons this release PR must wait for the owner. An empty list means it may merge."""
    reasons: list[str] = []
    head = pr["head"]
    if pr.get("state") != "open":
        reasons.append("PR is not open")
    if pr["base"]["ref"] != policy["base"]:
        reasons.append(f"base is {pr['base']['ref']}, not {policy['base']}")
    if (head.get("repo") or {}).get("full_name") != repo:
        reasons.append("head branch is not in this repository")
    if not re.match(policy["head_pattern"], head["ref"]):
        reasons.append(f"head is `{head['ref']}`, not a release/<stamp> branch")
    if pr.get("draft"):
        reasons.append("PR is a draft")
    labels = {l["name"] for l in pr.get("labels", [])}
    held = labels & set(policy.get("hold_labels", []))
    if held:
        reasons.append(f"held by label {', '.join(sorted(held))}")

    # Files: all of them, none held.
    if pr.get("changed_files") is not None and len(files) != pr["changed_files"]:
        reasons.append(f"file list incomplete ({len(files)} of {pr['changed_files']})")
    if len(files) > policy.get("max_files", 300):
        reasons.append(f"{len(files)} files changed (limit {policy.get('max_files', 300)})")
    if not files:
        reasons.append("no changed files")
    not_data = [r for r in (file_reason(f, policy) for f in files) if r]
    if not_data:
        shown = "; ".join(not_data[:8]) + (f"; and {len(not_data) - 8} more" if len(not_data) > 8 else "")
        reasons.append(f"{len(not_data)} file(s) need the owner: {shown}")

    # CI on the head commit.
    runs = [c for c in check_runs if c.get("name") not in SELF_CHECK_NAMES]
    if not runs:
        reasons.append("no CI check has run on the head commit")
    for c in runs:
        if c.get("status") != "completed":
            reasons.append(f"check `{c['name']}` is {c.get('status')}")
        elif c.get("conclusion") not in OK_CONCLUSIONS:
            reasons.append(f"check `{c['name']}` is {c.get('conclusion')}")

    # Staging deploy and any other commit status on the head commit (latest per context).
    latest: dict[str, str] = {}
    for s in statuses:  # GitHub lists newest first
        latest.setdefault(s["context"], s["state"])
    for ctx in policy["required_statuses"]:
        state = latest.get(ctx)
        if state != "success":
            reasons.append(f"`{ctx}` is {state or 'missing'} (staging has not deployed this commit)")
    for ctx, state in latest.items():
        if ctx not in policy["required_statuses"] and state != "success":
            reasons.append(f"status `{ctx}` is {state}")

    if main_behind_by:
        reasons.append(f"main has {main_behind_by} commit(s) the release does not contain")
    if pr.get("mergeable") is False or pr.get("mergeable_state") == "dirty":
        reasons.append("PR has merge conflicts")
    elif pr.get("mergeable") is None:
        reasons.append("GitHub has not computed mergeability yet")
    return reasons


# ---------- GitHub ----------

class GitHub:
    def __init__(self, token: str, repo: str):
        self.token, self.repo = token, repo

    def call(self, method: str, path: str, body: dict | None = None):
        url = path if path.startswith("https://") else f"https://api.github.com/repos/{self.repo}/{path}"
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, method=method, headers={
            "Authorization": f"Bearer {self.token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "release-automerge",
        })
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read()
            return json.loads(raw) if raw else None

    def pages(self, path: str, key: str | None = None, limit: int = 30) -> list:
        out: list = []
        sep = "&" if "?" in path else "?"
        for page in range(1, limit + 1):
            got = self.call("GET", f"{path}{sep}per_page=100&page={page}")
            items = got[key] if key else got
            out.extend(items)
            if len(items) < 100:
                break
        return out


def summarize(lines: list[str]) -> None:
    text = "\n".join(lines)
    print(text)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a") as fh:
            fh.write(text + "\n")


def run() -> int:
    mode = os.environ.get("RELEASE_AUTOMERGE", "dry-run").strip().lower() or "dry-run"
    if mode == "off":
        print("RELEASE_AUTOMERGE=off: nothing to do.")
        return 0
    repo = os.environ["GITHUB_REPOSITORY"]
    gh = GitHub(os.environ["GITHUB_TOKEN"], repo)
    policy = load_policy()
    only = os.environ.get("PR_NUMBER", "").strip()

    if only:
        prs = [gh.call("GET", f"pulls/{only}")]
    else:
        prs = gh.pages(f"pulls?state=open&base={policy['base']}")
    lines = [f"## Release auto-merge ({mode})", ""]
    failed = False
    for listed in prs:
        n = listed["number"]
        pr = gh.call("GET", f"pulls/{n}")  # full object: mergeable, changed_files
        if pr["base"]["ref"] != policy["base"] or pr.get("state") != "open":
            continue
        if not only and not (pr["head"]["ref"].startswith("release/") or pr["head"]["ref"] == "staging"):
            continue  # not a release PR (old feature or hotfix PRs into main stay with the owner, unreported)
        sha = pr["head"]["sha"]
        files = gh.pages(f"pulls/{n}/files")
        checks = gh.pages(f"commits/{sha}/check-runs", key="check_runs", limit=5)
        statuses = gh.pages(f"commits/{sha}/statuses", limit=3)
        compare = gh.call("GET", f"compare/{policy['base']}...{sha}")
        reasons = evaluate(pr, files, checks, statuses, compare.get("behind_by", 0), policy, repo)
        title = f"#{n} `{pr['head']['ref']}` {pr['title']}"
        if reasons:
            lines.append(f"- {title}: **waits for the owner**")
            lines.extend(f"  - {r}" for r in reasons)
            continue
        if mode != "on":
            lines.append(f"- {title}: would merge (dry run)")
            continue
        try:
            gh.call("PUT", f"pulls/{n}/merge", {
                "merge_method": "merge",
                "sha": sha,
                "commit_title": f"Merge pull request #{n} from {repo.split('/')[0]}/{pr['head']['ref']}",
                "commit_message": f"{pr['title']}\n\nAuto-merged: no held files, CI and staging green "
                                  f"(scripts/release_automerge.py, head {sha[:12]}).",
            })
        except urllib.error.HTTPError as e:
            failed = True
            lines.append(f"- {title}: merge refused by GitHub ({e.code}: {e.read()[:300]!r})")
            continue
        names = ", ".join(f"`{f['filename']}`" for f in files[:20]) + (" …" if len(files) > 20 else "")
        gh.call("POST", f"issues/{n}/comments", {"body": (
            f"Auto-merged (head `{sha[:12]}`): CI green, "
            + ", ".join(f"`{c}`" for c in policy["required_statuses"])
            + f" success, no file held by `.github/release-automerge.json`.\n\nFiles: {names}\n\n"
            "Production follows through box #1 pull-deploy. To keep a release for the owner, add the "
            "`hold` label before CI and staging finish.\n\n---\n_Generated by release-automerge_")})
        lines.append(f"- {title}: **merged**")
    if len(lines) == 2:
        lines.append("No open release PRs into main.")
    summarize(lines)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(run())
