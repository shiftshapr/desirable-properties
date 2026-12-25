#!/usr/bin/env python3
"""Build the back-of-book glossary for The Layered Web from the chapter glossaries on Gov Hub.

Each DP chapter ends with a "## Glossary" section that changes only through Gov Hub proposals
(patch mode glossary_term). This script merges every chapter's glossary into one alphabetical
glossary for the back of the book and writes:

  desirableproperties-book/content/local/glossary.md   the "Glossary" rail the reader shows
  desirableproperties-book/json/book-glossary.json     the same terms as data, with counts
  data/book-glossary/snapshot.json                      what Gov Hub said, so a rebuild is repeatable

How a term is treated (Version 1.1, owner decision 24 Dec 2026: "go into staging first"):

  * accepted, no open change          -> printed as approved
  * accepted, open edit               -> the corrected wording is printed, marked "awaiting approval";
                                         the accepted wording is left out (the 18 Dec review found most
                                         accepted entries wrong, so the old wording never reaches the book)
  * accepted, open removal            -> left out
  * open add                          -> printed, marked "awaiting approval"

Run it again as approvals land; nothing else needs to change. The published (main) book should be
rebuilt with --approved-only once steering has decided, which drops every term still awaiting approval.

Usage:
  python3 scripts/book_glossary.py                         # fetch from the site API, write all three files
  python3 scripts/book_glossary.py --from-snapshot         # rebuild from data/book-glossary/snapshot.json
  python3 scripts/book_glossary.py --approved-only         # print approved terms only

Data comes from the public site API, which reads Gov Hub:
  https://desirableproperties.org/api/workgroups/<wg>/glossary   accepted terms (the chapter's section)
  https://desirableproperties.org/api/workgroups/<wg>/review     open proposals with their approvals
fetched with curl (Python urllib is refused by the edge, as in dp_glossary_draft.py). Read-only: it never
writes to Gov Hub.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
BOOK = REPO / "desirableproperties-book"
OUT_MD = BOOK / "content" / "local" / "glossary.md"
OUT_JSON = BOOK / "json" / "book-glossary.json"
SNAPSHOT = REPO / "data" / "book-glossary" / "snapshot.json"
SITE = "https://desirableproperties.org"
APPROVALS_NEEDED = 2

# DP -> Gov Hub workgroup id (production); same table as scripts/dp_glossary_draft.py.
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

# Chapters without a workgroup (front matter). Their open terms are carried over from the last snapshot
# until a fetch path exists; they are listed under this label.
FRONT_MATTER = "Introduction"

HEADING_RE = re.compile(r"^##\s+(?:\d+\.\s+)?Glossary\s*$", re.I)
TERM_RE = re.compile(r"^\*\*([^*\n]{1,120}?)\*\*\s*:\s*(\S[\s\S]*)$")


# --------------------------------------------------------------------------
# Parsing

def parse_term(passage: str | None) -> tuple[str, str] | None:
    m = TERM_RE.match(str(passage or "").strip())
    return (m.group(1).strip(), m.group(2).strip()) if m else None


def term_key(term: str) -> str:
    return re.sub(r"\s+", " ", term.strip().lower())


def alpha_key(term: str) -> str:
    return re.sub(r"^[^0-9A-Za-z]+", "", term).lower()


def action_of(p: dict) -> str:
    if HEADING_RE.match(str(p.get("original") or "").strip()):
        return "add"
    return "edit" if str(p.get("proposed") or "").strip() else "remove"


def chapter_order(ch: str) -> tuple[int, int]:
    if ch == FRONT_MATTER:
        return (0, 0)
    m = re.match(r"DP(\d+)$", ch)
    return (1, int(m.group(1))) if m else (2, 0)


# --------------------------------------------------------------------------
# Merging one chapter

def chapter_terms(chapter: str, data: dict) -> tuple[list[dict], dict]:
    """The terms one chapter contributes to the book, and counts of what happened to each."""
    counts = {"approved": 0, "corrected_awaiting": 0, "new_awaiting": 0, "removal_awaiting": 0}
    accepted: dict[str, dict] = {}
    for passage in data.get("accepted") or []:
        parsed = parse_term(passage)
        if not parsed:
            continue
        accepted[term_key(parsed[0])] = {"term": parsed[0], "definition": parsed[1], "passage": passage.strip()}

    # One open proposal per term: the one with most approvals, then the newest.
    by_term: dict[str, dict] = {}
    for p in data.get("pending") or []:
        act = action_of(p)
        parsed = parse_term(p.get("proposed")) if act != "remove" else parse_term(p.get("original"))
        if act == "edit":
            # An edit is about the accepted term it rewrites (its original), even if it renames it.
            orig = parse_term(p.get("original"))
            key = term_key(orig[0]) if orig else (term_key(parsed[0]) if parsed else None)
        else:
            key = term_key(parsed[0]) if parsed else None
        if not key:
            continue
        p = dict(p, action=act)
        best = by_term.get(key)
        rank = (len(p.get("approvals") or []), str(p.get("created") or ""))
        if not best or rank > (len(best.get("approvals") or []), str(best.get("created") or "")):
            by_term[key] = p

    out: list[dict] = []
    for key, acc in accepted.items():
        p = by_term.pop(key, None)
        if p is None:
            out.append(entry(chapter, acc["term"], acc["definition"], "approved", None))
            counts["approved"] += 1
        elif p["action"] == "remove":
            counts["removal_awaiting"] += 1
        else:
            parsed = parse_term(p.get("proposed"))
            if parsed:
                out.append(entry(chapter, parsed[0], parsed[1], "awaiting", p.get("approvals")))
                counts["corrected_awaiting"] += 1
    for key, p in by_term.items():
        if p["action"] == "remove":
            continue  # removes a term that is not in the section any more: nothing to print
        parsed = parse_term(p.get("proposed"))
        if parsed:
            out.append(entry(chapter, parsed[0], parsed[1], "awaiting", p.get("approvals")))
            counts["new_awaiting"] += 1
    return out, counts


def entry(chapter: str, term: str, definition: str, status: str, approvals) -> dict:
    return {
        "term": term,
        "definition": definition,
        "chapter": chapter,
        "status": status,
        # None when the approvals could not be read (front matter); otherwise how many so far.
        "approvals": None if approvals is None and status == "awaiting" else len(approvals or []),
    }


# --------------------------------------------------------------------------
# Building the book glossary

def build(snapshot: dict, approved_only: bool = False) -> dict:
    chapters = snapshot.get("chapters") or {}
    terms: list[dict] = []
    per_chapter: dict[str, dict] = {}
    for ch in sorted(chapters, key=chapter_order):
        got, counts = chapter_terms(ch, chapters[ch])
        per_chapter[ch] = counts
        terms.extend(t for t in got if not approved_only or t["status"] == "approved")
    terms.sort(key=lambda t: (alpha_key(t["term"]), chapter_order(t["chapter"])))
    totals = {k: sum(c[k] for c in per_chapter.values()) for k in
              ("approved", "corrected_awaiting", "new_awaiting", "removal_awaiting")}
    totals["printed"] = len(terms)
    totals["awaiting"] = sum(1 for t in terms if t["status"] == "awaiting")
    return {
        "built_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source_fetched_at": snapshot.get("fetched_at"),
        "approved_only": approved_only,
        "approvals_needed": APPROVALS_NEEDED,
        "totals": totals,
        "chapters": per_chapter,
        "terms": terms,
    }


def long_date(iso: str | None) -> str:
    if not iso:
        return "an unknown date"
    d = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    return f"{d.day} {d.strftime('%B %Y')}"


def status_note(t: dict) -> str:
    if t["status"] != "awaiting":
        return ""
    if t["approvals"] is None:
        return " *Awaiting approval.*"
    return f" *Awaiting approval ({t['approvals']} of {APPROVALS_NEEDED}).*"


def render_md(glossary: dict) -> str:
    tot = glossary["totals"]
    when = long_date(glossary.get("source_fetched_at"))
    lines = [
        "<!-- Generated by scripts/book_glossary.py from the chapter glossaries on Gov Hub. "
        "Do not edit by hand: change a term through its chapter's Glossary tab, then rebuild. -->",
        "# Glossary",
        "",
        f"*The terms defined across The Layered Web, from each chapter's Glossary section as it stood on Gov Hub on {when}.*",
        "",
    ]
    if not glossary["approved_only"] and tot["awaiting"]:
        lines += [
            f"This is a working draft of the Version 1.1 glossary. {tot['approved']} terms are approved. "
            f"{tot['awaiting']} are marked *Awaiting approval*: corrected or new wording that the Version 1.1 steering "
            f"committee has not yet approved, each needing {APPROVALS_NEEDED} approvals by 31 December 2026. "
            "Where a term's correction is still waiting, only the corrected wording is shown, and terms waiting to be "
            f"removed ({tot['removal_awaiting']}) are left out. Terms still awaiting approval when the edition is "
            "published are left out of it.",
            "",
        ]
    lines += [
        "Each entry names the chapter that defines it. Where two chapters define the same term, both are given, "
        "each in its own chapter's sense.",
        "",
    ]
    letter = None
    for t in glossary["terms"]:
        first = (alpha_key(t["term"])[:1] or "#").upper()
        if not first.isalpha():
            first = "#"
        if first != letter:
            letter = first
            lines += [f"## {letter}", ""]
        lines += [f"**{t['term']}** ({t['chapter']}): {t['definition']}{status_note(t)}", ""]
    return "\n".join(lines).rstrip() + "\n"


# --------------------------------------------------------------------------
# Fetching

def curl_json(url: str) -> dict:
    out = subprocess.run(["curl", "-sf", "--max-time", "60", url], capture_output=True, check=True).stdout
    return json.loads(out)


def _read_json(path: Path) -> dict | None:
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError):
        return None


def fetch(site: str, previous: dict | None) -> dict:
    chapters: dict[str, dict] = {}
    for dp, wg in WORKGROUPS.items():
        gloss = curl_json(f"{site}/api/workgroups/{wg}/glossary")
        review = curl_json(f"{site}/api/workgroups/{wg}/review")
        pending = [
            {
                "id": i.get("govhubProposalId"),
                "original": i.get("originalText") or "",
                "proposed": i.get("proposedText") or "",
                "approvals": [a.get("userName") or "" for a in (i.get("approvals") or [])],
                "created": i.get("createdAt") or "",
            }
            for i in review.get("items") or []
            if "glossary" in str(i.get("patchMode") or "") and i.get("status") == "pending"
        ]
        chapters[dp] = {"accepted": [t["passage"] for t in gloss.get("terms") or []], "pending": pending}
    for source in (previous, _read_json(SNAPSHOT)):
        if source and FRONT_MATTER in (source.get("chapters") or {}):
            chapters[FRONT_MATTER] = source["chapters"][FRONT_MATTER]
            break
    return {"fetched_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "site": site, "chapters": chapters}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--from-snapshot", action="store_true", help="rebuild from the saved snapshot, no fetching")
    ap.add_argument("--approved-only", action="store_true", help="print approved terms only (for the published edition)")
    ap.add_argument("--site", default=SITE)
    ap.add_argument("--snapshot", default=str(SNAPSHOT))
    ap.add_argument("--out-md", default=str(OUT_MD))
    ap.add_argument("--out-json", default=str(OUT_JSON))
    args = ap.parse_args()

    snap_path = Path(args.snapshot)
    previous = json.loads(snap_path.read_text()) if snap_path.exists() else None
    if args.from_snapshot:
        if previous is None:
            print(f"No snapshot at {snap_path}", file=sys.stderr)
            return 1
        snapshot = previous
    else:
        snapshot = fetch(args.site.rstrip("/"), previous)
        snap_path.parent.mkdir(parents=True, exist_ok=True)
        snap_path.write_text(json.dumps(snapshot, indent=1, ensure_ascii=False) + "\n")

    glossary = build(snapshot, approved_only=args.approved_only)
    Path(args.out_md).write_text(render_md(glossary))
    Path(args.out_json).write_text(json.dumps(glossary, indent=1, ensure_ascii=False) + "\n")
    t = glossary["totals"]
    print(f"{t['printed']} terms printed: {t['approved']} approved, {t['awaiting']} awaiting approval; "
          f"{t['removal_awaiting']} left out pending removal")
    return 0


if __name__ == "__main__":
    sys.exit(main())
