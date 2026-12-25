#!/usr/bin/env python3
"""Tests for scripts/book_glossary.py: how chapter glossaries merge into the back-of-book glossary."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import book_glossary as bg  # noqa: E402

HEAD = "## Glossary"


def prop(original, proposed, approvals=1, created="2026-12-19T00:00:00"):
    return {"original": original, "proposed": proposed, "approvals": ["Daveed"] * approvals, "created": created}


class ChapterTerms(unittest.TestCase):
    def test_accepted_without_change_is_approved(self):
        terms, counts = bg.chapter_terms("DP2", {"accepted": ["**Agency theater**: Settings that change nothing."], "pending": []})
        self.assertEqual([(t["term"], t["status"]) for t in terms], [("Agency theater", "approved")])
        self.assertEqual(counts["approved"], 1)

    def test_open_edit_replaces_the_accepted_wording(self):
        old = "**Capture**: Bad old wording."
        new = "**Capture**: A failure where a small group entrenches power."
        terms, counts = bg.chapter_terms("DP2", {"accepted": [old], "pending": [prop(old, new)]})
        self.assertEqual(len(terms), 1)
        self.assertEqual(terms[0]["definition"], "A failure where a small group entrenches power.")
        self.assertEqual((terms[0]["status"], terms[0]["approvals"]), ("awaiting", 1))
        self.assertNotIn("Bad old wording", repr(terms))
        self.assertEqual(counts["corrected_awaiting"], 1)

    def test_renaming_edit_still_drops_the_old_term(self):
        old = "**Mandate transparency**: Not a definition."
        new = "**Mandate**: A published grant of authority."
        terms, _ = bg.chapter_terms("DP2", {"accepted": [old], "pending": [prop(old, new)]})
        self.assertEqual([t["term"] for t in terms], ["Mandate"])

    def test_open_removal_leaves_the_term_out(self):
        old = "**Transparency**: Decisions must be explainable."
        terms, counts = bg.chapter_terms("DP1", {"accepted": [old], "pending": [prop(old, "")]})
        self.assertEqual(terms, [])
        self.assertEqual(counts["removal_awaiting"], 1)

    def test_open_add_is_printed_awaiting(self):
        terms, counts = bg.chapter_terms("DP13", {"accepted": [], "pending": [prop(HEAD, "**Sandbox**: An execution context.", 0)]})
        self.assertEqual((terms[0]["term"], terms[0]["status"], terms[0]["approvals"]), ("Sandbox", "awaiting", 0))
        self.assertEqual(counts["new_awaiting"], 1)

    def test_unreadable_approvals_say_so(self):
        p = prop(HEAD, "**Metaweb**: The Web with a Meta-Layer above it.")
        p["approvals"] = None
        terms, _ = bg.chapter_terms("Introduction", {"accepted": [], "pending": [p]})
        self.assertIsNone(terms[0]["approvals"])
        self.assertEqual(bg.status_note(terms[0]), " *Awaiting approval.*")

    def test_competing_proposals_keep_the_one_with_most_approvals(self):
        a = prop(HEAD, "**Zone**: First wording.", 0, "2026-12-20T00:00:00")
        b = prop(HEAD, "**Zone**: Second wording.", 1, "2026-12-19T00:00:00")
        terms, _ = bg.chapter_terms("DP8", {"accepted": [], "pending": [a, b]})
        self.assertEqual([t["definition"] for t in terms], ["Second wording."])


class Build(unittest.TestCase):
    def snapshot(self):
        return {"fetched_at": "2026-12-25T02:08:49Z", "chapters": {
            "DP2": {"accepted": ["**Agency theater**: Settings that change nothing."], "pending": []},
            "DP1": {"accepted": [], "pending": [prop(HEAD, "**Semantic drift**: DP1 sense.")]},
            "DP5": {"accepted": [], "pending": [prop(HEAD, "**Semantic drift**: DP5 sense.")]},
        }}

    def test_alphabetical_and_same_term_in_chapter_order(self):
        g = bg.build(self.snapshot())
        self.assertEqual([(t["term"], t["chapter"]) for t in g["terms"]],
                         [("Agency theater", "DP2"), ("Semantic drift", "DP1"), ("Semantic drift", "DP5")])
        self.assertEqual(g["totals"]["printed"], 3)
        self.assertEqual(g["totals"]["awaiting"], 2)

    def test_approved_only_drops_terms_awaiting_approval(self):
        g = bg.build(self.snapshot(), approved_only=True)
        self.assertEqual([t["term"] for t in g["terms"]], ["Agency theater"])
        md = bg.render_md(g)
        self.assertNotIn("Awaiting approval", md)

    def test_markdown_marks_awaiting_terms_and_explains_them(self):
        md = bg.render_md(bg.build(self.snapshot()))
        self.assertIn("**Semantic drift** (DP1): DP1 sense. *Awaiting approval (1 of 2).*", md)
        self.assertIn("**Agency theater** (DP2): Settings that change nothing.\n", md)
        self.assertIn("31 December 2026", md)
        self.assertIn("## A", md)
        self.assertIn("## S", md)


if __name__ == "__main__":
    unittest.main()
