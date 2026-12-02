#!/usr/bin/env python3
"""Tests for scripts/release_automerge.py (policy matching and the merge decision). Run: python3 scripts/test_release_automerge.py"""
import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import release_automerge as ra  # noqa: E402

REPO = "shiftshapr/desirable-properties"
POLICY = ra.load_policy()


def f(name, status="modified", **kw):
    return {"filename": name, "status": status, **kw}


DATA_FILES = [
    f("changelog.json"),
    f("challenge-site/src/data/sessions/2026-11-30.ts"),
    f("challenge-site/src/data/sessions/2026-12-07.ts", "added"),
    f("challenge-site/src/data/sessions/2026-11-30-draft.json"),
    f("challenge-site/src/data/listening-2026-11-30-transcript.json"),
    f("challenge-site/scripts/current-session.test.mjs"),
]

GOOD_PR = {
    "number": 500, "state": "open", "draft": False, "title": "Release",
    "base": {"ref": "main"},
    "head": {"ref": "release/20261201-1700", "sha": "a" * 40, "repo": {"full_name": REPO}},
    "labels": [], "changed_files": len(DATA_FILES), "mergeable": True, "mergeable_state": "clean",
}
CHECKS = [
    {"name": "agree", "status": "completed", "conclusion": "success"},
    {"name": "check-changelog", "status": "completed", "conclusion": "success"},
    {"name": "check-rails", "status": "completed", "conclusion": "skipped"},
    {"name": "release-automerge", "status": "in_progress", "conclusion": None},
]
STATUSES = [
    {"context": "staging/desirableproperties-staging", "state": "success"},
    {"context": "staging/desirableproperties-book-staging", "state": "success"},
    {"context": "staging/desirableproperties-staging", "state": "pending"},  # older entry, newest wins
]


def decide(pr=None, files=None, checks=None, statuses=None, behind=0):
    return ra.evaluate(pr or GOOD_PR, DATA_FILES if files is None else files, CHECKS if checks is None else checks,
                       STATUSES if statuses is None else statuses, behind, POLICY, REPO)


class Globs(unittest.TestCase):
    def test_double_star(self):
        rx = ra.glob_to_regex("challenge-site/src/data/**/*.json")
        self.assertTrue(rx.match("challenge-site/src/data/a.json"))
        self.assertTrue(rx.match("challenge-site/src/data/sessions/x/y.json"))
        self.assertFalse(rx.match("challenge-site/src/data/a.ts"))
        self.assertFalse(rx.match("challenge-site/src/lib/a.json"))

    def test_single_star_stays_in_segment(self):
        rx = ra.glob_to_regex("challenge-site/src/data/sessions/*.ts")
        self.assertTrue(rx.match("challenge-site/src/data/sessions/2026-11-30.ts"))
        self.assertFalse(rx.match("challenge-site/src/data/sessions/sub/evil.ts"))

    def test_leading_double_star(self):
        rx = ra.glob_to_regex("**/.env*")
        self.assertTrue(rx.match(".env"))
        self.assertTrue(rx.match("challenge-site/.env.production"))


class Decision(unittest.TestCase):
    def test_clean_release_merges(self):
        self.assertEqual(decide(), [])

    def test_staging_as_head_never_merges(self):
        pr = copy.deepcopy(GOOD_PR)
        pr["head"]["ref"] = "staging"
        self.assertTrue(any("not a release/<stamp>" in r for r in decide(pr)))

    def test_fork_head_never_merges(self):
        pr = copy.deepcopy(GOOD_PR)
        pr["head"]["repo"] = {"full_name": "someone/desirable-properties"}
        self.assertTrue(any("not in this repository" in r for r in decide(pr)))

    def test_page_component_and_data_changes_merge(self):
        files = DATA_FILES + [
            f("challenge-site/src/app/events/[slug]/page.tsx", "added"),
            f("challenge-site/src/app/events/listening-2026-11-30/page.tsx", "removed"),
            f("challenge-site/src/components/sessions/SessionPageShell.tsx"),
            f("challenge-site/src/lib/sessions/session-phases.ts"),
            f("challenge-site/src/data/sessions/2026-12-07-record.json", "added"),
            f("challenge-site/public/images/x.png", "added"),
        ]
        self.assertEqual(decide(dict(GOOD_PR, changed_files=len(files)), files), [])

    def test_held_files_wait(self):
        for name in ["challenge-site/package.json", "challenge-site/package-lock.json", "challenge-site/.env.production",
                     "challenge-site/next.config.ts", "challenge-site/src/middleware.ts",
                     "challenge-site/src/instrumentation-node.ts", "challenge-site/src/app/api/ballots/[slug]/route.ts",
                     "challenge-site/src/lib/auth-session.ts", "challenge-site/src/lib/listening/auth.server.ts",
                     "challenge-site/src/app/auth/callback/page.tsx", ".github/workflows/x.yml",
                     "challenge-site/src/data/migrations/001.json", "challenge-site/ecosystem.config.js",
                     "challenge-site/nginx/site.conf", "challenge-site/deploy.sh", "scripts/govhub_dp_common.py",
                     "desirableproperties-book/viewer.htm"]:
            files = DATA_FILES + [f(name)]
            pr = dict(GOOD_PR, changed_files=len(files))
            self.assertTrue(any("need the owner" in r for r in decide(pr, files)), name)

    def test_rename_out_of_a_held_path_waits(self):
        files = [f("challenge-site/src/lib/x.ts", "renamed", previous_filename="challenge-site/src/app/api/x/route.ts")]
        self.assertTrue(decide(dict(GOOD_PR, changed_files=1), files))

    def test_unknown_file_status_waits(self):
        files = [f("challenge-site/src/data/sessions/2026-11-30-draft.json", "copied")]
        self.assertTrue(decide(dict(GOOD_PR, changed_files=1), files))

    def test_incomplete_file_list_waits(self):
        pr = dict(GOOD_PR, changed_files=len(DATA_FILES) + 1)
        self.assertTrue(any("incomplete" in r for r in decide(pr)))

    def test_red_or_running_ci_waits(self):
        bad = copy.deepcopy(CHECKS)
        bad[0]["conclusion"] = "failure"
        self.assertTrue(any("`agree` is failure" in r for r in decide(checks=bad)))
        running = copy.deepcopy(CHECKS)
        running[1].update(status="in_progress", conclusion=None)
        self.assertTrue(any("in_progress" in r for r in decide(checks=running)))

    def test_no_ci_at_all_waits(self):
        self.assertTrue(decide(checks=[CHECKS[-1]]))

    def test_staging_not_deployed_waits(self):
        self.assertTrue(any("missing" in r for r in decide(statuses=STATUSES[1:2])))
        failed = [{"context": "staging/desirableproperties-staging", "state": "failure"}] + STATUSES
        self.assertTrue(any("is failure" in r for r in decide(statuses=failed)))

    def test_other_failed_status_waits(self):
        extra = [{"context": "ci/other", "state": "pending"}] + STATUSES
        self.assertTrue(any("ci/other" in r for r in decide(statuses=extra)))

    def test_main_ahead_waits(self):
        self.assertTrue(any("main has 2" in r for r in decide(behind=2)))

    def test_hold_label_draft_and_conflicts_wait(self):
        self.assertTrue(decide(dict(GOOD_PR, labels=[{"name": "hold"}])))
        self.assertTrue(decide(dict(GOOD_PR, draft=True)))
        self.assertTrue(decide(dict(GOOD_PR, mergeable=False, mergeable_state="dirty")))
        self.assertTrue(decide(dict(GOOD_PR, mergeable=None)))


if __name__ == "__main__":
    unittest.main(verbosity=1)
