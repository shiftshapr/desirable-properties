#!/usr/bin/env python3
"""Draft per-chapter glossaries (DP1-DP24) plus a composite DP glossary.

Version 1.1 prototype. Read-only: this script fetches the public chapter text
from Gov Hub and writes markdown + JSON drafts to a local folder for co-editor
review. It never writes to Gov Hub and never publishes anything.

Definitions are *extractive*: each one is a sentence or gloss lifted from the
chapter, with its section reference, so reviewers can see exactly where it came
from. Lifted text is a candidate, not a definition: most of it is not in
glossary form. Only candidates that pass glossary_form.glossary_entry_problems()
and were not lifted from a list item, table row, numbered step or section
heading go in dpN-glossary-block.md, and even those are machine-extracted
candidates that a co-editor must reword and review before anything is filed
(see docs/DP-GLOSSARY-1.1-DESIGN.md). Everything else stays on the review sheet
as "needs a definition".

Usage:
  python3 scripts/dp_glossary_draft.py --out docs/glossary-1.1-draft
  python3 scripts/dp_glossary_draft.py --chapters DP1,DP7,DP14 --out /tmp/g
  python3 scripts/dp_glossary_draft.py --cache /tmp/dp-cache --offline

Chapter text comes from
  https://interfacehub.net/api/workgroups/<wg-id>/            -> ML-Draft id
  https://interfacehub.net/api/doc/draft/<draft>/chapter-passages/
fetched with curl (Python urllib is refused with 403 by the edge).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from glossary_form import glossary_entry_problems  # noqa: E402

API = "https://interfacehub.net/api"

# DP -> Gov Hub workgroup id (production).
WORKGROUPS = {
    "DP1": "96273b2b-e58c-428d-8cce-1be26687116b",
    "DP2": "75c263bf-4d0e-4d7f-915e-7d506f106cf3",
    "DP3": "7d9e62a0-72bd-4558-9dc7-b8001899e8dd",
    "DP4": "f683490b-6bf5-4585-bcfd-afc74c170bcb",
    "DP5": "dec1db2f-6677-4329-ad57-e9f4abb3da8a",
    "DP6": "e0730aae-493d-45ce-a8c0-0bdc0d3e5f46",
    "DP7": "c49258e5-6e5e-4bb4-839b-c61f42099a78",
    "DP8": "a7bc9478-da04-468b-8768-7fee9dc31224",
    "DP9": "7ac4c580-1ed3-456f-805f-125b27258333",
    "DP10": "168dccaa-89fc-4b00-9241-07aa2719496a",
    "DP11": "371797c5-4735-43a5-aa93-7d90cd6e0ef2",
    "DP12": "12e966fc-6079-45d8-8ad6-16828143fa16",
    "DP13": "d886a09a-cf04-4547-a42e-0c720da1f693",
    "DP14": "fdd101f8-b2be-4008-a2ed-18fbcc855eaa",
    "DP15": "f8b8ed6f-4f5d-43d2-a83c-0ed0dd1dd417",
    "DP16": "38427a5c-fabe-4966-ba4c-fbb321bb1767",
    "DP17": "19d2ccb3-8a6c-4fee-b1fd-2d2baecacb99",
    "DP18": "d15e61c7-0417-4ff7-b4c2-2cd05a6f64a6",
    "DP19": "403d8ad3-64ee-421b-93a6-0718ca936d3d",
    "DP20": "1ef75c00-8e5c-4c4c-b40d-03482c06bf22",
    "DP21": "56fc8940-05c7-4dbd-8935-04e924880bc2",
    "DP22": "615ec91b-62e1-4bf6-90a5-e8f5082e4d7e",
    "DP23": "65e5cd3c-c78b-48ad-a0dc-910b8137e8b6",
    "DP24": "b745371e-4497-42a2-91d6-18f7c5667e26",
}

# Book-wide vocabulary that DP10 5.5 names as needing shared treatment, plus
# the book's own process terms. Picked up in any chapter that uses them.
SHARED_SEED = [
    "meta-layer", "Metaweb", "Overweb", "overlay", "bridge", "zone",
    "smart tag", "presence", "agent", "credential", "reputation",
    "containment", "governance receipt", "sociotechnical zone",
    "Desirable Property", "ML-Draft", "ML-RFC", "provenance", "steward",
    "rough consensus", "Sybil", "pseudonymity", "kill switch",
]

SEED_KEYS: set[str] = set()  # filled after norm_key is defined

# Chapter-template headings and labels that are structure, not terms.
STRUCTURAL_HEADINGS = re.compile(
    r"^(purpose|problem statement|threats and failure modes|core principle|"
    r"primary mechanisms|governance, accountability|incentives and power|"
    r"community signals|evaluation criteria|implementation patterns|"
    r"foresight and failure|relationship to|relationship between|non-goals|minimum |"
    r"open questions|path toward|closing orientation|example|detection|"
    r"correction|retrospective|containment$|why |what |how |overview|summary|"
    r"introduction|definition of |thresholds|incident classes|other drivers|"
    r"cross-dp|mts|massive transformational)",
    re.I,
)
STOP_LABELS = re.compile(
    r"^(example|examples|why this matters|what this feels like|without this|"
    r"in plain words|failure|failure mode|verification|note|anchor principle|"
    r"massive transformational purpose|common patterns.*|external protection|"
    r"internal containment|shared / cross-cutting|dp\d+.*|must|should|may|"
    r"primary|secondary|scope|status|result|goal|goals|risk|risks)\.?:?$",
    re.I,
)
GENERIC_SINGLE = {
    "scope", "time", "budget", "rate", "outcomes", "signals", "memory",
    "governance", "detection", "correction", "containment", "integrity",
    "auditability", "contestability", "verifiability", "truthfulness",
    "accessibility", "interruptibility", "observable state", "incentives",
    "external", "internal", "visible", "executable", "portable", "auditable",
    "independence", "failure mode", "foresight and failure design", "shared",
    "condition", "outcome", "participant", "system", "action", "signal",
}


@dataclass
class Hit:
    term: str
    definition: str
    section: str
    source: str  # gloss | label | acronym | defsentence | heading | inline | shared
    strength: int
    # where the text was lifted from: para | list | step | table | heading
    context: str = "para"


@dataclass
class Entry:
    key: str
    term: str
    dp: str
    hits: list[Hit] = field(default_factory=list)
    count: int = 0
    acronym: str = ""

    @property
    def best(self) -> Hit:
        return max(self.hits, key=lambda h: (h.strength, len(h.definition) > 40))

    spread: int = 0  # how many other chapters use the term
    see_also: list[str] = field(default_factory=list)
    note: str = ""  # reviewer note on a machine-drafted definition
    senses: bool = False  # drafted book-wide wording over chapter senses

    def candidate(self) -> tuple[Hit, list[str]]:
        """The hit to show as this entry's candidate definition, and why it can't go in a block.

        The first explicitly defined hit (strongest first) that passes block_problems() wins;
        if none does, the best hit is returned with its problems.
        """
        ranked = sorted(self.hits, key=lambda h: (h.strength, len(h.definition) > 40), reverse=True)
        for h in ranked:
            if not hit_problems(self.term, h):
                return h, []
        return self.best, hit_problems(self.term, self.best)

    @property
    def score(self) -> float:
        # explicit definitions first, then terms the chapter leans on, then
        # terms readers will meet elsewhere in the book
        return (self.best.strength * 5 + 3 * min(self.count, 8)
                + 2 * min(self.spread, 6) + 2 * len({h.source for h in self.hits}))


# Every block entry is only this: a machine-extracted candidate. Gov Hub proposals seeded from a
# block must say so rather than present lifted chapter text as a finished definition.
CANDIDATE_NOTE = "Machine-extracted candidate, not reviewed: needs a co-editor's wording."

# Top-level chapter sections whose labelled lines are mechanisms, measures, patterns, steps or
# questions rather than defined terms.
MECHANISM_SECTIONS = re.compile(
    r"\b(mechanisms?|structural conditions?|evaluation|criteria|measures?|metrics?|implementation|"
    r"patterns?|path toward|open questions?|future work|minimum|non-goals?|incentives and power|"
    r"community signals?|governance, accountability|agency surfaces?|foresight|relationship to|"
    r"relationship between|conformance|reference implementations?|system layer)\b",
    re.I,
)

CONTEXT_PROBLEM = {
    "mechanism": "lifted from a list of mechanisms, measures, patterns or questions (a feature, not a defined term)",
    "list": "lifted from a list item",
    "table": "lifted from a table row",
    "step": "lifted from a numbered step",
    "heading": "lifted from a section heading and the sentence under it",
}


def hit_problems(term: str, hit: Hit) -> list[str]:
    """Why a lifted hit can't go in a dpN-glossary-block.md (empty list: it may, as a candidate)."""
    out = []
    if hit.strength < 3:
        out.append("used in context only; the chapter never defines it")
    if hit.context in CONTEXT_PROBLEM:
        out.append(CONTEXT_PROBLEM[hit.context])
    return out + glossary_entry_problems(term, hit.definition)


# --------------------------------------------------------------------------
# Fetching

def curl_json(url: str) -> dict:
    out = subprocess.run(
        ["curl", "-sf", "--max-time", "60", url], capture_output=True, check=True
    ).stdout
    return json.loads(out)


def load_chapter(dp: str, cache: Path | None, offline: bool) -> tuple[list[str], dict]:
    meta_path = cache / f"{dp}.meta.json" if cache else None
    text_path = cache / f"{dp}.json" if cache else None
    if cache and text_path.exists() and (offline or meta_path.exists()):
        meta = json.loads(meta_path.read_text()) if meta_path.exists() else {"dp": dp}
        return json.loads(text_path.read_text())["passages"], meta
    if offline:
        sys.exit(f"--offline but no cached text for {dp} in {cache}")
    wg = curl_json(f"{API}/workgroups/{WORKGROUPS[dp]}/")
    draft = wg["document_href"].strip("/").split("/")[2]
    data = curl_json(f"{API}/doc/draft/{draft}/chapter-passages/")
    meta = {
        "dp": dp,
        "workgroup_id": WORKGROUPS[dp],
        "draft_id": draft,
        "label": wg.get("document_label", ""),
        "name": wg.get("name", ""),
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    if cache:
        cache.mkdir(parents=True, exist_ok=True)
        text_path.write_text(json.dumps(data))
        meta_path.write_text(json.dumps(meta))
    return data["passages"], meta


# --------------------------------------------------------------------------
# Text helpers

def clean_inline(s: str) -> str:
    s = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", s)
    s = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"[*_`]{1,3}", "", s)
    s = re.sub(r"^\s*(Example|Why this matters|What this feels like|In plain words)\s*(\([^)]*\))?:\s*", "", s)
    return re.sub(r"\s+", " ", s).strip()


def norm_key(term: str) -> str:
    k = term.lower().replace("–", "-").replace("—", "-")
    k = re.sub(r"\(.*?\)", "", k)
    k = re.sub(r"[^a-z0-9 -]", "", k).replace("-", " ")
    words = []
    for w in k.split():
        if len(w) > 4 and w.endswith("ies"):
            w = w[:-3] + "y"
        elif len(w) > 3 and w.endswith("s") and not w.endswith(("ss", "us", "is")):
            w = w[:-1]
        words.append(w)
    return " ".join(words)


SEED_KEYS.update(norm_key(t) for t in SHARED_SEED)


def first_sentence(s: str, limit: int = 320) -> str:
    s = clean_inline(s)
    m = re.match(r"(.+?[.!?])(\s|$)", s)
    out = m.group(1) if m else s
    return out if len(out) <= limit else out[: limit - 1].rsplit(" ", 1)[0] + "…"


def line_context(line: str) -> str:
    """Where a line of chapter markdown sits: list item, numbered step, table row or paragraph."""
    line = line.strip()
    if line.startswith("|"):
        return "table"
    if re.match(r"^\d+[.)]\s", line):
        return "step"
    if re.match(r"^[-*+]\s", line):
        return "list"
    if line.startswith("#"):
        return "heading"
    return "para"


def context_at(text: str, pos: int) -> str:
    """line_context() of the line holding character `pos` of `text`."""
    start = text.rfind("\n", 0, pos) + 1
    end = text.find("\n", pos)
    return line_context(text[start:end if end != -1 else len(text)])


def sentence_with_context(text: str, needle: str) -> tuple[str, str]:
    """First complete declarative sentence (not a question) holding `needle`, and its line's context."""
    for line in text.split("\n"):
        line = line.strip()
        if not line or line.startswith(("|", "#", ">")):
            continue
        ctx = line_context(line)
        plain = clean_inline(re.sub(r"^[-*]\s+|^\d+\.\s+", "", line))
        for sent in re.split(r"(?<=[.!?])\s+", plain):
            if (needle.lower() in sent.lower() and 25 <= len(sent) <= 400
                    and sent.endswith(".") and sent[0].isupper()
                    and not re.match(r"^(Example|Failure|Verification|Without this)\b", sent)
                    and not sent.endswith(":.")):
                return sent, ctx
    return "", "para"


def sentence_containing(text: str, needle: str) -> str:
    """First complete declarative sentence (not a list fragment or question)."""
    return sentence_with_context(text, needle)[0]


def tidy(defn: str) -> str:
    defn = defn.strip()
    if defn and defn[0].islower():
        defn = defn[0].upper() + defn[1:]
    defn = defn.rstrip(":").strip()
    if defn and defn[-1] not in ".!?…":
        defn += "."
    return defn


def is_termlike(t: str, max_words: int = 6) -> bool:
    t = t.strip()
    if not t or len(t) < 3 or len(t.split()) > max_words or not t[0].isalpha():
        return False
    if t[-1] in ".?!;," or re.search(r"\bDP\d+\b", t):
        return False
    if re.match(r"^(the|a|an|and|or|not|no|all|every|this|these|when|if|without|with|by|for|to|in|of|on|example|we|you|it|they|our|i)\b", t, re.I):
        return False
    if re.search(r"\b(is|are|must|should|can|will|was|does|do)\b", t, re.I):
        return False
    return bool(re.search(r"[A-Za-z]{3}", t))


# --------------------------------------------------------------------------
# Extraction

def parse_sections(passages: list[str]):
    """Yield (section_ref, heading_text, gloss, body_passages)."""
    sec, head, gloss, body = "", "", "", []
    for p in passages:
        p = p.strip()
        if p.startswith("<!--") or p.startswith("!["):
            continue
        m = re.match(r"^(#{1,4})\s+(.*)", p, re.S)
        if m:
            if head:
                yield sec, head, gloss, body
            line, _, rest = m.group(2).partition("\n")
            n = re.match(r"^(\d+(?:\.\d+)*)\.?\s+(.*)", line.strip())
            sec, head = (n.group(1), n.group(2)) if n else ("", line.strip())
            rest = rest.strip()
            gloss = rest.split("\n")[0] if rest and not rest.startswith("-") else ""
            body = [rest] if rest else []
        else:
            body.append(p)
    if head:
        yield sec, head, gloss, body


GLOSSARY_HEADING = re.compile(r"^##\s+(?:\d+\.\s+)?Glossary\s*$", re.I)
ENTRY_RE = re.compile(r"^\*\*(.+?)\*\*\s*[:—–]\s*(.+)$", re.S)


def split_glossary(passages: list[str]) -> tuple[list[str], list[tuple[str, str, list[str]]] | None]:
    """Split a chapter into (body passages, glossary entries).

    The 1.1 glossary is a `## Glossary` section at the end of the chapter,
    one passage per term:  **Term**: Definition. *See also:* A, B.
    Returns entries=None when the chapter has no glossary section yet.
    """
    start = next((i for i, p in enumerate(passages) if GLOSSARY_HEADING.match(p.strip().split("\n")[0])), None)
    if start is None:
        return passages, None
    end = next((j for j in range(start + 1, len(passages))
                if re.match(r"^#{1,2}\s", passages[j].strip())), len(passages))
    entries = []
    for p in passages[start + 1:end]:
        m = ENTRY_RE.match(p.strip())
        if not m:
            continue
        term, rest = m.group(1).strip().rstrip(":"), m.group(2).strip()
        see = []
        sm = re.search(r"\*?See also:?\*?:?\s*(.+?)\.?\s*$", rest, re.I)
        if sm:
            see = [x.strip() for x in sm.group(1).split(",") if x.strip()]
            rest = rest[: sm.start()].strip()
        entries.append((term, rest, see))
    return passages[:start] + passages[end:], entries


def approved_entries(dp: str, entries: list[tuple[str, str, list[str]]], body_plain: str) -> list[Entry]:
    out = []
    for term, defn, see in entries:
        e = Entry(key=norm_key(term), term=term, dp=dp)
        e.hits.append(Hit(term, defn, "Glossary", "approved", 5))
        e.see_also = see
        base = re.sub(r"\s*\(.*?\)", "", term).lower()
        e.count = len(re.findall(r"\b" + re.escape(base), body_plain))
        out.append(e)
    return out


def alpha_key(term: str) -> str:
    return re.sub(r"^[^0-9A-Za-z]+", "", term).casefold()


def extract(dp: str, passages: list[str]) -> dict[str, Entry]:
    entries: dict[str, Entry] = {}
    full = "\n\n".join(passages)
    full_plain = clean_inline(full).lower()

    def add(term: str, hit: Hit, acronym: str = ""):
        term = clean_inline(term).strip(" :–—-")
        term = re.sub(r"\s+(in|within|for) the (meta-layer|metaweb|overweb)$", "", term, flags=re.I)
        if term[:1].islower() and not re.match(r"^[a-z]+-[A-Z]", term):
            term = term[0].upper() + term[1:]
        key = norm_key(term)
        if not key or key in GENERIC_SINGLE or STOP_LABELS.match(term):
            return
        # one-word terms only when explicitly defined or on the shared list;
        # otherwise emphasis/headings throw up words like "Structural"
        if " " not in key and hit.source in ("inline", "heading") and key not in SEED_KEYS:
            return
        if hit.source == "label" and hit.strength == 3 and " " not in key:
            return
        e = entries.setdefault(key, Entry(key=key, term=term, dp=dp))
        hit.term = term
        hit.definition = tidy(hit.definition)
        e.hits.append(hit)
        if acronym:
            e.acronym = acronym

    parent = ""
    for sec, head, gloss, body in parse_sections(passages):
        ref = f"§{sec}" if sec else head[:40]
        body_text = "\n\n".join(body)
        if sec and "." not in sec:
            parent = head
        # named failure modes under "Threats and Failure Modes" are core vocabulary
        head_strength = 3 if re.search(r"threat|failure mode", parent, re.I) else 2
        # Under mechanism, measure, pattern or question sections, a labelled line names a feature
        # the chapter asks for (or a metric, step or question), not a term it defines.
        in_list_section = bool(MECHANISM_SECTIONS.search(parent) or MECHANISM_SECTIONS.search(head))

        def ctx(c: str) -> str:
            return "mechanism" if in_list_section and c == "para" else c

        # A. headings (with or without a one-line gloss beneath)
        h = re.sub(r"\s*\(.*?\)\s*$", "", head).strip()
        h = re.sub(r"^\d+\.\s*", "", h)
        dm = re.match(r"^(?:Definition of|Defining|What (?:is|are))\s+(?:an?\s+|the\s+)?(.+?)\??$", h, re.I)
        if dm and is_termlike(dm.group(1)):
            first = next((b for b in body if b and not b.startswith(("-", "|", "#"))), "")
            if first:
                add(dm.group(1), Hit(dm.group(1), first_sentence(first), ref, "defheading", 4,
                                     line_context(first)))
        elif sec and "." in sec and is_termlike(h) and not STRUCTURAL_HEADINGS.match(h):
            if gloss and not gloss.startswith(("*", "-")):
                add(h, Hit(h, first_sentence(gloss), ref, "gloss", 4, ctx(line_context(gloss))))
            else:
                first = next((b for b in body if b and not b.startswith(("-", "|", "#", "*Example"))), "")
                if first:
                    # a heading with the first sentence under it: a name for a section, not a defined term
                    add(h, Hit(h, first_sentence(first), ref, "heading", head_strength, "heading"))
        # B. **Label:** definition   /   - **Label**: definition
        for m in re.finditer(r"(?m)^\s*(?:[-*]\s+)?\*\*([^*\n]{2,60}?)\*\*\s*[:—–]\s*(.+)$", body_text):
            t, d = m.group(1).rstrip(":"), m.group(2)
            if not d.strip():
                continue
            if is_termlike(t, 5):
                add(t, Hit(t, first_sentence(d), ref, "label", 4, ctx(context_at(body_text, m.start(1)))))
        for m in re.finditer(r"(?m)^\s*(?:[-*]\s+)?\*\*([^*\n]{2,60}?):\*\*\s*(.+)$", body_text):
            t, d = m.group(1), m.group(2)
            if is_termlike(t, 5):
                add(t, Hit(t, first_sentence(d), ref, "label", 4, ctx(context_at(body_text, m.start(1)))))
        # C. Acronym expansions: Conflict of Interest (COI)
        for m in re.finditer(r"((?:[A-Z][\w-]*\s+(?:of\s+|and\s+|for\s+|the\s+)?){1,6})\(([A-Z][A-Z0-9-]{1,9}s?)\)", clean_inline(body_text + " " + head)):
            words, acr = m.group(1).strip(), m.group(2).rstrip("s")
            caps = [w[0] for w in re.split(r"[\s-]+", words) if w and w[0].isupper()]
            if acr.startswith("DP") or acr.startswith("ML"):
                continue
            tail = "".join(caps)[-len(acr):]
            if tail == acr.replace("-", ""):
                term = " ".join(words.split()[-max(len(acr), 1):]) if len(words.split()) > len(acr) else words
                d, ctx = sentence_with_context(body_text, acr)
                if not d:
                    d, ctx = sentence_with_context(body_text, term)
                add(f"{term} ({acr})", Hit(term, d, ref, "acronym", 3, ctx), acronym=acr)
        # B2. mid-sentence "**term**: definition"
        for m in re.finditer(r"\*\*([^*\n]{3,50}?)\*\*\s*:\s+([^\n]+)", body_text):
            t = m.group(1)
            if is_termlike(t, 5) and not m.group(0).lstrip().startswith(("- **", "* **")):
                d = re.split(r"(?<=[.!?])\s", clean_inline(m.group(2)))[0]
                if len(d) >= 20:
                    add(t, Hit(t, d, ref, "label", 3, ctx(context_at(body_text, m.start(1)))))
        # D. definitional sentences
        for line in body_text.split("\n"):
            ctx = line_context(line)
            plain = clean_inline(re.sub(r"^\s*(?:[-*+]|\d+[.)])\s+", "", line))
            for sent in re.split(r"(?<=[.!?])\s+", plain):
                m = re.match(r"^(?:An?\s+|The\s+)?([A-Za-z][\w -]{2,50}?)\s+(?:is defined as|refers to|means|is the term for|denotes)\s+(.{20,})", sent)
                if not m:
                    # generic "A reality anchor is an enduring digital artifact ..."
                    m = re.match(r"^(?:An?)\s+([a-z][\w -]{2,40}?)\s+is\s+(?:an?|the)\s+(.{20,})", sent)
                if m and is_termlike(m.group(1), 5):
                    add(m.group(1), Hit(m.group(1), sent, ref, "defsentence", 3, ctx))
        # E. inline bold noun phrases
        for m in re.finditer(r"\*\*([^*\n]{3,40})\*\*", body_text):
            t = m.group(1).strip()
            if t.endswith(":") or not is_termlike(t, 4) or t[0].isdigit():
                continue
            d, ctx = sentence_with_context(body_text, t)
            if d:
                add(t, Hit(t, d, ref, "inline", 1, ctx))

    # F. shared book-wide seeds
    for seed in SHARED_SEED:
        pat = re.compile(r"\b" + re.escape(seed.lower()) + r"s?\b")
        if pat.search(full_plain):
            key = norm_key(seed)
            if key not in entries:
                for sec, head, gloss, body in parse_sections(passages):
                    d, ctx = sentence_with_context("\n".join(body), seed)
                    if d:
                        add(seed, Hit(seed, d, f"§{sec}" if sec else head[:40], "shared", 2, ctx))
                        break

    for e in entries.values():
        base = re.sub(r"\s*\(.*?\)", "", e.term).lower()
        e.count = len(re.findall(r"\b" + re.escape(base), full_plain))
        if e.acronym:
            e.count += len(re.findall(r"\b" + re.escape(e.acronym.lower()) + r"\b", full_plain))
    return entries


def select(entries: dict[str, Entry], limit: int, dp: str = "", texts: dict[str, str] | None = None) -> list[Entry]:
    for e in entries.values():
        pat = re.compile(r"\b" + re.escape(re.sub(r"\s*\(.*?\)", "", e.term).lower()))
        e.spread = sum(1 for d, t in (texts or {}).items() if d != dp and pat.search(t))
    keep = [e for e in entries.values()
            if e.best.definition and (e.best.strength >= 3 or e.count >= 2)]
    keep.sort(key=lambda e: -e.score)
    # at most 4 terms from any one section, so a single list (e.g. a metrics
    # table) cannot crowd out the chapter's core concepts
    picked, per_sec = [], Counter()
    for e in keep:
        if per_sec[e.best.section] < 4:
            picked.append(e)
            per_sec[e.best.section] += 1
        if len(picked) == limit:
            break
    return sorted(picked, key=lambda e: alpha_key(e.term))


# --------------------------------------------------------------------------
# Composite merge

def jaccard(a: str, b: str) -> float:
    sw = {"the", "a", "an", "of", "and", "or", "to", "in", "is", "are", "for", "that", "with", "by", "on", "as", "be"}
    ta = {w for w in re.findall(r"[a-z]+", a.lower()) if w not in sw}
    tb = {w for w in re.findall(r"[a-z]+", b.lower()) if w not in sw}
    return len(ta & tb) / len(ta | tb) if ta and tb else 0.0


def merge(per_dp: dict[str, list[Entry]], texts: dict[str, str], titles: dict[str, str] | None = None):
    titles = {dp: norm_key(t) for dp, t in (titles or {}).items()}
    groups: dict[str, list[Entry]] = defaultdict(list)
    for dp, ents in per_dp.items():
        for e in ents:
            groups[e.key].append(e)
    merged = []
    for key, ents in groups.items():
        # home chapter: the chapter whose title names the term, then the
        # most explicit definition, then the most uses
        in_title = lambda e: bool(re.search(r"\b" + re.escape(key) + r"\b", titles.get(e.dp, "")))
        ents.sort(key=lambda e: (not in_title(e), -e.best.strength, -e.count, dp_num(e.dp)))
        home = ents[0]
        pat = re.compile(r"\b" + re.escape(re.sub(r"\s*\(.*?\)", "", home.term).lower()))
        used_in = [dp for dp, t in texts.items() if pat.search(t)]
        # Only explicit definitions (gloss, label, acronym, definitional
        # sentence) can conflict; a chapter that merely uses a term does not.
        defining = [e for e in ents if e.best.strength >= 3]
        if not defining:
            status = "needs-definition"
        elif len(defining) == 1:
            status = "single-source"
        else:
            sims = [jaccard(defining[0].best.definition, e.best.definition) for e in defining[1:]]
            status = "consistent" if min(sims) >= 0.3 else "divergent"
        pk = f" {key} "
        related = {k for k in groups if k != key and (pk in f" {k} " or f" {k} " in pk)}
        # see-also links written in a chapter's own Glossary section
        related |= {norm_key(t) for e in ents for t in e.see_also} - {key}
        related = sorted(related)
        merged.append({
            "key": key, "term": home.term, "home": home.dp, "entries": ents, "related": related,
            "status": status, "used_in": sorted(used_in, key=dp_num),
        })
    merged.sort(key=lambda m: alpha_key(m["term"]))
    return merged


def dp_num(dp: str) -> int:
    return int(dp[2:])


# --------------------------------------------------------------------------
# Rendering

SOURCE_LABEL = {
    "gloss": "section heading + gloss line",
    "defheading": "\"Definition of …\" section",
    "label": "bold label definition",
    "acronym": "acronym expansion",
    "defsentence": "definitional sentence",
    "heading": "section heading + first sentence",
    "inline": "emphasised term in context",
    "shared": "book-wide term (DP10 §5.5 list)",
    "approved": "chapter Glossary section",
    "machine": "machine-drafted from how the chapters use the term",
}


def block_entries(ents: list[Entry]) -> list[tuple[Entry, Hit]]:
    """Entries whose candidate passed every check, with the hit to use, in alphabetical order."""
    out = []
    for e in ents:
        hit, problems = e.candidate()
        if not problems:
            out.append((e, hit))
    return sorted(out, key=lambda eh: alpha_key(eh[0].term))


def render_block(ents: list[Entry]) -> str:
    """Machine-extracted candidates for the chapter's `## Glossary` section, term by term.

    Only entries that pass hit_problems() go in: an explicit definition, not lifted from a list
    item, table row, numbered step or heading, in glossary form. Everything else stays on the
    review sheet as "needs a definition". Nothing here is reviewed: a co-editor rewords and
    approves each entry before it is filed (the file opens with a comment saying so, which Gov
    Hub's parse_block skips because it is not a term passage).
    """
    defined = block_entries(ents)
    keys = {e.key: e.term for e, _ in defined}
    parts = [f"<!-- {CANDIDATE_NOTE} Generated by scripts/dp_glossary_draft.py from chapter text. "
             "Do not file these as they stand: a person reviews and rewords each entry first. -->",
             "## Glossary"]
    for e, hit in defined:
        see = e.see_also or [t for k, t in keys.items() if k != e.key and (
            re.search(r"(^|\s)" + re.escape(e.key) + r"($|\s)", k) or re.search(r"(^|\s)" + re.escape(k) + r"($|\s)", e.key))]
        line = f"**{e.term}**: {hit.definition}"
        if see:
            line += " *See also:* " + ", ".join(sorted(see, key=alpha_key)) + "."
        parts.append(line)
    return "\n\n".join(parts) + "\n"


def render_chapter(dp: str, meta: dict, ents: list[Entry], texts: dict[str, str], stamp: str,
                   approved: list[Entry] | None = None) -> str:
    title = meta.get("name") or dp
    lines = [
        f"# Glossary draft — {title}",
        "",
        f"> **Status:** machine draft for Version 1.1 co-editor review. Not part of Version 1.0.  ",
        f"> **Source:** {meta.get('label', dp)} (draft `{meta.get('draft_id', '?')}`), text fetched {meta.get('fetched_at', stamp)}.  ",
        f"> **Method:** candidates are lifted from the chapter itself, with section references. "
        f"{CANDIDATE_NOTE} Co-editors rewrite each into a plain-language definition, "
        f"then mark it accept, edit or drop.",
        "",
    ]
    if approved is None:
        lines += [
            f"The chapter has no `## Glossary` section yet. `{dp.lower()}-glossary-block.md` holds the "
            f"{len(block_entries(ents))} candidates below that passed the form check, in alphabetical order. "
            "They are not reviewed: each needs a co-editor's wording before it is filed. Entries marked "
            "*Needs a definition* say why they were kept out of the block.",
            "",
        ]
    else:
        have = {e.key for e in approved}
        ents = [e for e in ents if e.key not in have]
        lines += [
            f"The chapter already has a `## Glossary` section with {len(approved)} terms. "
            "Below are candidates **not yet in it**, to propose one by one from the Glossary tab.",
            "",
        ]
    lines += [f"{len(ents)} candidate terms.", ""]
    for e in ents:
        h, problems = e.candidate()
        others = [d for d, t in texts.items() if d != dp and re.search(r"\b" + re.escape(re.sub(r"\s*\(.*?\)", "", e.term).lower()), t)]
        if problems:
            label = ("Needs a definition; text lifted" if h.strength >= 3
                     else "Needs a definition; usage in context")
        else:
            label = "Candidate definition (machine-extracted, not reviewed)"
        lines += [
            f"### {e.term}",
            "",
            f"**{label}** ({h.section}): {h.definition}",
            "",
            f"- Source: {SOURCE_LABEL[h.source]} · used {e.count}× in {dp}"
            + (f" · also appears in {', '.join(sorted(others, key=dp_num))}" if others else ""),
        ]
        if problems:
            lines.append("- Kept out of the block: " + "; ".join(problems))
        lines += [
            "- Plain-language definition: _to be written by co-editors_",
            "- Review: [ ] accept  [ ] edit  [ ] drop",
            "",
        ]
    return "\n".join(lines)


def render_composite(merged: list[dict], dps: list[str], stamp: str, modes: dict[str, str] | None = None,
                     rulings: dict | None = None) -> str:
    rulings = rulings or {"drop": [], "rename": [], "definitions": []}
    counts = Counter(m["status"] for m in merged)
    modes = modes or {}
    from_chapter = [dp for dp in dps if modes.get(dp) == "chapter"]
    from_draft = [dp for dp in dps if modes.get(dp) != "chapter"]
    lines = [
        "# Desirable Properties — Composite Glossary (Version 1.1 draft)",
        "",
        "> **Status:** generated from the chapters' `## Glossary` sections, falling back to machine drafts "
        "for chapters that have none yet. Not part of Version 1.0. Never edited by hand: fix a term in its chapter.  ",
        f"> **Built:** {stamp} from {len(dps)} chapters ({dps[0]}–{dps[-1]}).  ",
        f"> **From chapter Glossary sections:** {', '.join(from_chapter) or 'none yet'}.  ",
        f"> **From machine drafts:** {', '.join(from_draft) or 'none'}.  ",
        "> **How to read:** alphabetical. Each term's main wording comes from its home chapter "
        "(the chapter whose title names it, else the one that defines it most explicitly). "
        "Where other chapters define it too, their wording is listed under it, labelled by DP. "
        "*Divergent* terms are defined differently in different chapters; both meanings stay visible "
        "until the chapters agree (DP23 §5.3).",
        "",
        f"{len(merged)} terms · {counts['consistent']} consistent across chapters · "
        f"{counts['divergent']} divergent (need a ruling) · {counts['single-source']} defined in one chapter · "
        f"{counts['drafted']} with a machine-drafted definition awaiting co-editor review · "
        f"{counts['needs-definition']} used but never explicitly defined "
        f"({sum(1 for m in merged if m['status'] == 'needs-definition' and len(m['used_in']) >= 3)} of them in 3+ chapters).",
        "",
    ]
    if rulings["drop"] or rulings["rename"] or counts["drafted"]:
        lines += ["## Rulings applied (owner, 6 Dec 2026)", "",
                  "From `glossary-rulings.json`. Terms that two chapters defined differently were settled this way:", ""]
        for r in rulings["drop"]:
            lines.append(f"- **{r['term']}** in {r['dp']}: dropped. {r['why']}")
        for r in rulings["rename"]:
            lines.append(f"- **{r['term']}** in {r['dp']}: renamed **{r['to']}**. {r['why']}")
        for m in merged:
            if m["status"] == "drafted" and getattr(m["entries"][0], "senses", False):
                lines.append(f"- **{m['term']}**: one book-wide definition (machine-drafted), with each chapter's "
                             f"wording kept under it as that chapter's sense.")
        lines += ["", "## Machine-drafted definitions (need co-editor review)", "",
                  "These terms are used across the book but no chapter defined them, or the chapters' wording "
                  "could not serve as a definition. Each was drafted from how the chapters use the term; the "
                  "passages it draws on are listed with it. Co-editors edit the wording and propose it in the "
                  "home chapter's Glossary bundle (or the front-matter glossary for book-wide terms).", ""]
        for m in merged:
            if m["status"] == "drafted":
                lines.append(f"- **{m['term']}** — home: {m['home']}")
        lines.append("")
    if counts["divergent"]:
        lines += ["## Needs a ruling (defined differently in more than one chapter)", ""]
        for m in merged:
            if m["status"] == "divergent":
                lines.append(f"- **{m['term']}** — defined in {', '.join(e.dp for e in m['entries'] if e.best.strength >= 3)}")
        lines.append("")
    if any(m["status"] == "needs-definition" and len(m["used_in"]) >= 3 for m in merged):
        lines += ["## Needs a definition (used in 3+ chapters, never explicitly defined)", ""]
        for m in merged:
            if m["status"] == "needs-definition" and len(m["used_in"]) >= 3:
                lines.append(f"- **{m['term']}** — used in {len(m['used_in'])} chapters; proposed home {m['home']}")
        lines.append("")
    lines += ["## Terms", ""]
    letter = ""
    for m in merged:
        first = m["term"][0].upper()
        if first != letter:
            letter = first
            lines += [f"### {letter}", ""]
        home = m["entries"][0]
        tag = {"single-source": "", "consistent": " · consistent", "divergent": " · **divergent**",
               "needs-definition": " · **needs definition** (usage shown)",
               "drafted": " · **machine-drafted**, needs co-editor review"}[m["status"]]
        if m["status"] == "drafted":
            lines += [
                f"**{m['term']}** — {home.best.definition} *(machine-drafted)*",
                "",
                f"- Home: {m['home']}{tag} · used in {', '.join(m['used_in']) or '—'}",
                f"- Drafted from: {home.best.section[len('basis: '):]}",
            ]
            if getattr(home, "note", ""):
                lines.append(f"- Note: {home.note}")
        else:
            lines += [
                f"**{m['term']}** — {home.best.definition} *({home.dp} {home.best.section})*",
                "",
                f"- Home chapter: {m['home']}{tag} · used in {', '.join(m['used_in']) or m['home']}",
            ]
        for e in m["entries"][1:]:
            if e.best.strength >= 3:  # usage-only chapters are already in "used in"
                lines.append(f"- {e.dp} sense ({e.best.section}): {e.best.definition}")
        if m["related"]:
            names = {mm["key"]: mm["term"] for mm in merged}
            lines.append("- See also: " + ", ".join(names.get(r, r) for r in m["related"]))
        lines.append("")
    return "\n".join(lines)


def to_json(merged: list[dict], stamp: str) -> list[dict]:
    """Term objects shaped after DP10 §5.5.1 (minimal term object model)."""
    out = []
    for m in merged:
        home = m["entries"][0]
        out.append({
            "term_id": "dp-gl-" + m["key"].replace(" ", "-"),
            "term": m["term"],
            "plain_definition": None,
            "technical_definition": home.best.definition,
            "examples": [],
            "related_terms": ["dp-gl-" + r.replace(" ", "-") for r in m["related"]],
            "aliases": sorted({e.term for e in m["entries"]} - {m["term"]}) + ([home.acronym] if home.acronym else []),
            "translations": {},
            "zone_overrides": {e.dp: e.best.definition for e in m["entries"][1:] if e.best.strength >= 3},
            "version": "0.1.0",
            "status": "active" if home.best.source == "approved" else "draft",
            "machine_drafted": home.best.source == "machine",
            # what a proposal seeded from this term must say about it (never "verbatim" = correct)
            "review_note": None if home.best.source == "approved" else CANDIDATE_NOTE,
            "form_problems": [] if home.best.source == "approved" else home.candidate()[1],
            "provenance": {
                "home_chapter": m["home"],
                "sources": [{"dp": e.dp, "section": e.best.section,
                             "method": "machine-drafted" if e.best.source == "machine" else e.best.source}
                            for e in m["entries"]],
                "generated_by": "scripts/dp_glossary_draft.py",
            },
            "dispute_status": "under review" if m["status"] == "divergent" else "undisputed",
            "merge_status": m["status"],
            "used_in": m["used_in"],
            "last_updated": stamp,
        })
    return out


# --------------------------------------------------------------------------
# Rulings (glossary-rulings.json): owner decisions applied on top of the drafts

FRONT = "Front matter"


def load_rulings(path: str) -> dict:
    p = Path(path) if path else None
    if not p or not p.exists():
        return {"drop": [], "rename": [], "definitions": []}
    r = json.loads(p.read_text())
    for k in ("drop", "rename", "definitions"):
        r.setdefault(k, [])
    return r


def apply_rulings(per_dp: dict[str, list[Entry]], rulings: dict) -> None:
    """Drop or rename chapter entries in place (affects blocks, sheets and composite)."""
    drops = {(d["dp"], norm_key(d["term"])) for d in rulings["drop"]}
    renames = {(r["dp"], norm_key(r["term"])): r["to"] for r in rulings["rename"]}
    for dp, ents in per_dp.items():
        keep = []
        for e in ents:
            if (dp, e.key) in drops:
                continue
            new = renames.get((dp, e.key))
            if new:
                e.term = new
                # keep the qualifier in the key so the two senses stay separate entries
                e.key = norm_key(new.replace("(", "").replace(")", ""))
                for h in e.hits:
                    h.term = new
            keep.append(e)
        per_dp[dp] = keep


def drafted_entries(rulings: dict) -> list[Entry]:
    out = []
    for d in rulings["definitions"]:
        e = Entry(key=norm_key(d["term"]), term=d["term"], dp=d["home"])
        e.hits.append(Hit(d["term"], d["definition"], "basis: " + d["basis"], "machine", 3))
        e.acronym = ""
        e.see_also = []
        e.note = d.get("note", "")
        e.senses = bool(d.get("senses"))
        out.append(e)
    return out


def apply_drafted(merged: list[dict], drafted: list[Entry], texts: dict[str, str]) -> None:
    """Put machine-drafted definitions into the composite. Chapter wording stays
    listed under the term as that chapter's sense."""
    by_key = {m["key"]: m for m in merged}
    for d in drafted:
        pat = re.compile(r"\b" + re.escape(d.term.lower()))
        used_in = sorted((dp for dp, t in texts.items() if pat.search(t)), key=dp_num)
        m = by_key.get(d.key)
        if m is None:
            m = {"key": d.key, "term": d.term, "related": [], "entries": [], "used_in": used_in}
            merged.append(m)
            by_key[d.key] = m
        # chapter senses are kept only where a chapter explicitly defines the term
        senses = [e for e in m["entries"] if e.best.strength >= 3 and e.best.source != "machine"]
        m.update({"term": d.term, "home": d.dp, "entries": [d] + senses, "status": "drafted",
                  "used_in": sorted(set(m["used_in"]) | set(used_in), key=dp_num)})
    merged.sort(key=lambda m: alpha_key(m["term"]))


# --------------------------------------------------------------------------

def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="docs/glossary-1.1-draft", help="output folder")
    ap.add_argument("--chapters", default="", help="comma list of chapters to write per-chapter files for (default: all)")
    ap.add_argument("--limit", type=int, default=30, help="max terms per chapter")
    ap.add_argument("--cache", default="", help="folder to cache fetched chapter JSON")
    ap.add_argument("--offline", action="store_true", help="use only cached chapter text")
    ap.add_argument("--rulings", default="docs/glossary-1.1-draft/glossary-rulings.json",
                    help="owner rulings and machine-drafted definitions to apply (skipped if missing)")
    ap.add_argument("--if-changed", action="store_true",
                    help="skip the composite rebuild when no chapter's glossary input changed (cached by hash)")
    args = ap.parse_args()

    cache = Path(args.cache) if args.cache else None
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    all_dps = list(WORKGROUPS)
    want = [c.strip().upper() for c in args.chapters.split(",") if c.strip()] or all_dps

    passages, metas, texts, per_dp, approved, modes, prints = {}, {}, {}, {}, {}, {}, {}
    for dp in all_dps:  # composite always needs every chapter
        raw, metas[dp] = load_chapter(dp, cache, args.offline)
        # the glossary section itself is neither extracted from nor counted as usage
        passages[dp], gl = split_glossary(raw)
        texts[dp] = clean_inline("\n\n".join(passages[dp])).lower()
        approved[dp] = approved_entries(dp, gl, texts[dp]) if gl is not None else None
    for dp in all_dps:
        per_dp[dp] = select(extract(dp, passages[dp]), args.limit, dp, texts)
    rulings = load_rulings(args.rulings)
    apply_rulings(per_dp, rulings)
    drafted = drafted_entries(rulings)

    for dp in want:
        path = out / f"{dp.lower()}-glossary.md"
        path.write_text(render_chapter(dp, metas[dp], per_dp[dp], texts, stamp, approved[dp]))
        print(f"wrote {path} ({len(per_dp[dp])} candidates)")
        if approved[dp] is None:
            block = out / f"{dp.lower()}-glossary-block.md"
            block.write_text(render_block(per_dp[dp]))
            print(f"wrote {block}")
    front = [e for e in drafted if e.dp == FRONT]
    if front:
        block = out / "frontmatter-glossary-block.md"
        block.write_text(render_block(front))
        print(f"wrote {block} ({len(front)} book-wide terms, machine-drafted)")

    # Composite: a chapter's own Glossary section wins; otherwise its draft.
    comp_in = {}
    for dp in all_dps:
        if approved[dp] is not None:
            comp_in[dp], modes[dp] = approved[dp], "chapter"
        else:
            comp_in[dp], modes[dp] = per_dp[dp], "draft"
        src = json.dumps([(e.term, e.best.definition) for e in comp_in[dp]], ensure_ascii=False)
        prints[dp] = {"mode": modes[dp], "hash": hashlib.sha256(src.encode()).hexdigest()[:16],
                      "draft_id": metas[dp].get("draft_id")}
    prints["rulings"] = {"hash": hashlib.sha256(json.dumps(rulings, sort_keys=True).encode()).hexdigest()[:16]}

    cache_file = out / "composite-glossary.json"
    if args.if_changed and cache_file.exists():
        try:
            if json.loads(cache_file.read_text()).get("sources") == prints:
                print(f"{cache_file} is up to date; composite not rebuilt")
                return
        except (ValueError, AttributeError):
            pass

    merged = merge(comp_in, texts, {dp: m.get("name", "") for dp, m in metas.items()})
    apply_drafted(merged, drafted, texts)
    (out / "composite-glossary.md").write_text(render_composite(merged, all_dps, stamp, modes, rulings))
    cache_file.write_text(json.dumps(
        {"built_at": stamp, "sources": prints, "terms": to_json(merged, stamp)},
        indent=1, ensure_ascii=False))
    c = Counter(m["status"] for m in merged)
    print(f"wrote {out/'composite-glossary.md'} ({len(merged)} terms; {dict(c)})")


if __name__ == "__main__":
    main()
