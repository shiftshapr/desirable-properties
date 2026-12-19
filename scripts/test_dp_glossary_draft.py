#!/usr/bin/env python3
"""Tests for the glossary form check (scripts/glossary_form.py) and the block gate in
scripts/dp_glossary_draft.py. Run: python3 scripts/test_dp_glossary_draft.py (or python3 -m pytest)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import dp_glossary_draft as g  # noqa: E402
from glossary_form import clause_verb, glossary_entry_problems  # noqa: E402

GOOD_DEFINITION = ("Stable, publicly discoverable reference points that remain available "
                   "regardless of changing platforms, institutions, or political environments.")

# Shapes found wrong in the 6 Dec 2026 glossary filing, each with a definition that would
# otherwise pass, so the term alone has to fail it (and the other way round).
BAD_TERMS = [
    ("Attach provenance", "step name"),
    ("Define reporting formats", "action item"),
    ("Voice example", "example label"),
    ("Learnerid", "schema field"),
    ("learnerId", "schema field"),
    ("learner_id", "schema field"),
    ("Severity: Low, medium, high", "field and its values"),
    ("Speed vs. safety", "tension pair"),
    ("Who decides when zones conflict?", "open question"),
    ("Real-Time Transparency Signals", "title-case headword"),
    ("Severity", "single generic word"),
]
BAD_DEFINITIONS = [
    ("Appropriate safeguards", "Appropriate safeguards may include.", "cut off before a list"),
    ("Data rights", "Participants should be able to.", "cut off before a list"),
    ("Escalation path", "The route a dispute takes to:", "ends with a colon"),
    ("Declaration", "A declaration is the publisher's own claim about a page.", "restates the term"),
    ("Consent receipt", "Systems MUST issue a receipt for every consent decision.", "requirement"),
    ("Consent receipt", "Every consent decision should produce a receipt for the participant.", "requirement"),
    ("Escalation path", "Who decides when a local dispute becomes a global one?", "question"),
    ("Severity", "Low, medium, high.", "list of values"),
    ("Anti-deception constraints", "Detect and mitigate selective disclosure and UI distortion.", "instruction"),
    ("Interoperability theater", "Systems simulate openness while preserving control.", "sentence, not a noun phrase"),
    ("Scale condition", "Subsidiarity fails when escalation thresholds are undefined.", "sentence, not a noun phrase"),
    ("Slow failure", "When rewards remain technically correct but drift from desired outcomes.", "clause"),
]
GOOD_ENTRIES = [
    ("Reality anchors", GOOD_DEFINITION),
    ("Proof of humanity", "Mechanisms that let a participant show they are a unique human without revealing who they are."),
    ("Model Context Protocol (MCP)", "An open protocol that lets AI applications connect to outside tools and data sources."),
    ("Sybil", "A fake identity, one of many that a single actor runs to look like many independent participants."),
    ("ML-RFC", "A more formal Meta-Layer consensus document. An ML-Draft is promoted to an ML-RFC once rough consensus supports it."),
    ("Audit trail", "A time-ordered record of the actions taken on an object and who took them."),
]


class FormCheckTest(unittest.TestCase):
    def test_bad_terms_rejected(self):
        for term, why in BAD_TERMS:
            with self.subTest(term=term, why=why):
                self.assertTrue(glossary_entry_problems(term, GOOD_DEFINITION), f"{term!r} ({why}) passed")

    def test_bad_definitions_rejected(self):
        for term, definition, why in BAD_DEFINITIONS:
            with self.subTest(definition=definition, why=why):
                self.assertTrue(glossary_entry_problems(term, definition), f"{definition!r} ({why}) passed")

    def test_good_entries_pass(self):
        for term, definition in GOOD_ENTRIES:
            with self.subTest(term=term):
                self.assertEqual(glossary_entry_problems(term, definition), [])

    def test_reasons_are_named(self):
        probs = glossary_entry_problems("Declaration", "A declaration is the publisher's own claim.")
        self.assertTrue(any("restates the term" in p for p in probs), probs)
        probs = glossary_entry_problems("Appropriate safeguards", "Appropriate safeguards may include.")
        self.assertTrue(any("cut off" in p for p in probs), probs)

    def test_clause_verb_reads_first_sentence_only(self):
        self.assertEqual(clause_verb("A consensus document. It is formal."), "")
        self.assertEqual(clause_verb("Objects move but lose meaning."), "move")


CHAPTER = [
    "# DP99 – Test chapter",
    "## 2. Problem Statement",
    "**Reality anchors**: " + GOOD_DEFINITION,
    "**Declaration**: A declaration is the publisher's own claim about a page and its sources.",
    "- **Voice example**: A participant records a voice note and attaches it to a thread.\n"
    "- **Witness chain**: Signed statements from people who saw an event happen in person.",
    "1. **Attach provenance**: Each artifact carries a source record from the moment it is made.\n"
    "2. **Seal record**: A tamper-evident copy kept by an independent custodian for later checks.",
    "| Field | Meaning |\n|---|---|\n| **Severity**: Low, medium, high | how bad it is |",
    "## 5. Primary Mechanisms and Structural Conditions",
    "### 5.1 Transparent environments\nVisible context for rules, actors, and system state.\n"
    "- MUST expose policy versions",
]


class BlockGateTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.entries = g.extract("DP99", CHAPTER)
        cls.block = g.render_block(list(cls.entries.values()))

    def terms_in_block(self):
        return {line.split("**")[1] for line in self.block.splitlines() if line.startswith("**")}

    def test_only_well_formed_paragraph_definition_reaches_block(self):
        self.assertEqual(self.terms_in_block(), {"Reality anchors"})

    def test_contexts_recorded(self):
        ctx = {e.term: e.best.context for e in self.entries.values()}
        self.assertEqual(ctx.get("Reality anchors"), "para")
        self.assertEqual(ctx.get("Witness chain"), "list")
        self.assertEqual(ctx.get("Seal record"), "step")
        self.assertEqual(ctx.get("Transparent environments"), "mechanism")

    def test_rejected_entries_stay_on_sheet_with_reasons(self):
        sheet = g.render_chapter("DP99", {"name": "DP99"}, list(self.entries.values()), {}, "now")
        self.assertIn("### Witness chain", sheet)
        self.assertIn("Kept out of the block: lifted from a list item", sheet)
        self.assertIn("restates the term", sheet)
        self.assertIn(g.CANDIDATE_NOTE, sheet)
        self.assertNotIn("ready-to-propose", sheet)

    def test_block_says_it_is_an_unreviewed_candidate(self):
        self.assertTrue(self.block.startswith("<!-- " + g.CANDIDATE_NOTE))
        self.assertIn("## Glossary", self.block)
        self.assertNotIn("verbatim", self.block.lower())

    def test_block_comment_is_not_a_term_passage(self):
        # Gov Hub's parse_block keeps only passages that read "**Term**: Definition".
        passages = [p.strip() for p in self.block.split("\n\n")]
        terms = [p for p in passages if g.ENTRY_RE.match(p)]
        self.assertEqual(len(terms), 1)

    def test_line_context(self):
        self.assertEqual(g.line_context("- **X**: y"), "list")
        self.assertEqual(g.line_context("3. **X**: y"), "step")
        self.assertEqual(g.line_context("| **X** | y |"), "table")
        self.assertEqual(g.line_context("**X**: y"), "para")


if __name__ == "__main__":
    unittest.main()
