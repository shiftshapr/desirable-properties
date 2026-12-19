#!/usr/bin/env python3
"""Form check for a Desirable Properties glossary entry: is "**Term**: Definition." a real one?

The 1.1 glossary generator (scripts/dp_glossary_draft.py) lifts candidate terms from chapter
text. Review of the 6 Dec 2026 run found most lifted entries were not glossary entries at all:
step names ("Attach provenance"), example labels ("Voice example"), schema fields ("Learnerid"),
action items ("Define reporting formats"), "X vs. Y" tension pairs, open questions, definitions
cut off before a list ("Appropriate safeguards may include."), definitions that restate the term
("A declaration is the publisher's own claim"), MUST/SHOULD requirements and title-case
headwords. glossary_entry_problems() names those faults so the generator can keep such entries
off the ready-to-file block. Passing the check does not make a definition right: every entry
still needs a co-editor's wording before it is filed.

Gov Hub has a port of this check in services/dp_glossary_form.py (interface-gov-hub). Keep the
two in step.
"""
from __future__ import annotations

import re

# One-word headwords too generic to be a glossary term on their own.
GENERIC_WORDS = {
    "action", "actions", "approach", "auditability", "budget", "condition", "containment",
    "context", "contestability", "correction", "data", "detection", "evidence", "example",
    "examples", "executable", "external", "failure", "governance", "goal", "goals", "incentives",
    "input", "inputs", "integrity", "internal", "interruptibility", "level", "mechanism",
    "memory", "method", "metric", "metrics", "note", "notes", "outcome", "outcomes", "output",
    "outputs", "owner", "participant", "policy", "portable", "process", "purpose", "rate",
    "reason", "requirement", "requirements", "response", "result", "risk", "risks", "role",
    "roles", "rule", "rules", "scope", "severity", "shared", "signal", "signals", "source",
    "status", "step", "steps", "system", "target", "test", "tests", "time", "trigger",
    "truthfulness", "type", "user", "users", "verifiability", "visible", "voice", "auditable",
    "accessibility", "independence",
}

# Verbs that, as the first word, make a label an instruction or a step, not a term.
# Words that are just as often nouns at the start of a term (review, audit, record, report,
# map, log, test, design, support, update, issue, track, measure, document, capture, store,
# run, build, set, signal, flag, link, label, mark, share, limit, use, display, check) are
# left out on purpose: "Audit trail" is a term.
IMPERATIVE_VERBS = {
    "add", "adopt", "allow", "apply", "archive", "assign", "attach", "avoid", "bind", "collect",
    "compare", "create", "declare", "define", "deliver", "detect", "disclose", "emit", "enable",
    "encode", "ensure", "escalate", "establish", "explain", "expose", "fetch", "gather", "give",
    "identify", "implement", "introduce", "invite", "keep", "launch", "maintain", "make",
    "mitigate", "monitor", "notify", "offer", "preserve", "prevent", "prioritize", "prioritise",
    "protect", "provide", "publish", "reduce", "register", "remove", "require", "restore",
    "retain", "revoke", "rotate", "send", "separate", "shape", "show", "submit", "validate",
    "verify",
}

# A definition is a noun phrase ("Stable, publicly discoverable reference points that ..."), not a
# sentence with its own subject and verb ("Systems simulate openness while preserving control").
# The check looks for a finite verb before the first relative word or preposition.
AUXILIARIES = {
    "is", "are", "was", "were", "has", "have", "had", "can", "cannot", "may", "might", "will",
    "would", "could", "do", "does", "did", "must", "should", "shall", "isn't", "aren't",
    "can't", "won't", "doesn't", "don't",
}
# Verbs in their base form ("Systems favor", "Objects move"): counted only right after a plural
# noun, so "Data use" or "Policy change" are not read as clauses.
BASE_VERBS = {
    "accumulate", "allow", "amplify", "appear", "become", "break", "bypass", "carry", "cause",
    "collapse", "combine", "compete", "concentrate", "conflict", "converge", "create", "decay",
    "decide", "degrade", "depend", "determine", "distort", "diverge", "dominate", "drift", "emerge",
    "enable", "erode", "evolve", "exceed", "exploit", "expose", "extract", "fail", "favor",
    "favour", "flow", "fragment", "gain", "generate", "give", "grow", "happen", "hide", "hold",
    "ignore", "increase", "influence", "interact", "introduce", "keep", "know", "lack", "leak",
    "lose", "make", "manipulate", "mask", "mean", "migrate", "mislead", "move", "obscure",
    "occur", "operate", "outpace", "override", "persist", "prevent", "produce", "propose",
    "provide", "receive", "reduce", "reflect", "regain", "rely", "remain", "require", "restrict",
    "see", "seek", "seem", "shift", "simulate", "spread", "summarize", "take", "trace", "travel",
    "try", "undermine", "want", "weaken",
}
# Third-person forms that are rarely plural nouns ("PDPP exposes", "Subsidiarity fails").
THIRD_PERSON_VERBS = {v + "s" for v in BASE_VERBS if not v.endswith(("s", "y", "h", "x"))} | {
    "amplifies", "bypasses", "carries", "relies", "tries", "goes", "does", "has", "is", "was",
} - {"breaks", "conflicts", "drifts", "flows", "fragments", "gains", "lacks", "leaks", "means",
     "shifts", "traces", "wants"}
CLAUSE_STARTERS = {"when", "if", "because", "although", "though", "while", "whenever", "unless",
                   "once", "since", "where", "not"}
HEAD_BOUNDARY = {
    "that", "which", "who", "whom", "whose", "where", "whereby", "when", "while", "as", "because",
    "if", "unless", "so", "although", "of", "in", "on", "for", "with", "by", "to", "from",
    "across", "between", "over", "under", "into", "above", "below", "among", "within", "without",
    "through", "about", "against", "at", "beyond", "via", "toward", "towards", "after", "before",
}


def clause_verb(definition: str) -> str:
    """The finite verb that makes `definition` a sentence rather than a noun phrase, or ''."""
    first = re.split(r"(?<=[.!?])\s+", (definition or "").strip(), maxsplit=1)[0]
    toks = re.findall(r"[A-Za-z][A-Za-z'’-]*|[;:(]", first)
    if not toks:
        return ""
    if toks[0].lower() in CLAUSE_STARTERS:
        return toks[0]
    prev = ""
    for i, tok in enumerate(toks):
        low = tok.lower()
        if tok in ";:(" or (i > 0 and low in HEAD_BOUNDARY):
            break
        if i > 0 and (low in AUXILIARIES or low in THIRD_PERSON_VERBS):
            return tok
        if i > 0 and low in BASE_VERBS and prev.endswith("s") and not prev.endswith(("ss", "us", "is")):
            return tok
        prev = low
    return ""

# Words a sentence can end on only when a list or clause was meant to follow.
LEAD_IN_ENDINGS = re.compile(
    r"\b(include|includes|including|such as|as follows|the following|following|e\.g|i\.e|"
    r"for example|for instance|like|namely|to|of|for|with|by|from|between|into|and|or|"
    r"must|should|can|could|will|would|may|might|able to|the|a|an)$",
    re.I,
)
REQUIREMENT_WORDS = re.compile(r"\b(MUST|SHOULD|SHALL|MAY|REQUIRED|RECOMMENDED)\b|\b(must|should|shall)\b")
SMALL_WORDS = {"a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "of", "on", "or",
               "the", "to", "vs", "via", "with"}
# Proper names that are written in title case on purpose.
PROPER_TERMS = {"desirable property", "desirable properties", "meta-layer initiative"}


def _words(s: str) -> list[str]:
    return re.findall(r"[A-Za-z][A-Za-z'’-]*", s)


def _norm(s: str) -> str:
    s = re.sub(r"\(.*?\)", " ", s.lower())
    s = re.sub(r"[^a-z0-9 ]", " ", s.replace("-", " ").replace("–", " "))
    out = []
    for w in s.split():
        if len(w) > 3 and w.endswith("s") and not w.endswith(("ss", "us", "is")):
            w = w[:-1]
        out.append(w)
    return " ".join(out)


def term_problems(term: str) -> list[str]:
    """Reasons the headword is not a glossary term (empty list: it may be one)."""
    t = (term or "").strip()
    if not t:
        return ["no term"]
    out = []
    bare = re.sub(r"\s*\([^)]*\)\s*$", "", t).strip()  # "Model Context Protocol (MCP)" -> name only
    words = bare.split()
    if t.endswith("?"):
        out.append("term is a question")
    if t.endswith(":") or re.search(r":\s*\S", t):
        out.append("term holds a label and a value (a field or a list header)")
    if re.search(r"\s(vs\.?|versus)\s", t, re.I):
        out.append("term is a 'vs.' pair (a tension, not a term)")
    if re.search(r"\bexamples?\b", t, re.I):
        out.append("term is an example label")
    if re.search(r"[a-z][A-Z]", bare) and " " not in bare and not re.search(r"[A-Z]{2}", bare):
        out.append("term looks like a schema field (camelCase)")
    elif re.search(r"\w_\w|\w\.\w", bare):
        out.append("term looks like a schema field (snake_case or dotted)")
    elif len(words) == 1 and re.fullmatch(r"[A-Za-z]{4,}(id|ids|url|uri)", bare) and bare.lower() not in {
            "hybrid", "liquid", "rapid", "valid", "invalid", "avoid", "fluid", "candid", "solid", "humid",
            "pyramid", "rigid", "vivid", "lucid", "splendid"}:
        out.append("term looks like a schema field (identifier)")
    if words and words[0].lower() in IMPERATIVE_VERBS:
        out.append("term is an instruction or step (starts with a verb)")
    if len(words) == 1 and bare.lower() in GENERIC_WORDS:
        out.append("term is a single generic word")
    content = [w for w in words if w.lower() not in SMALL_WORDS]
    if (len(content) >= 2 and not re.search(r"\([A-Z][A-Z0-9-]+s?\)", t)
            and _norm(bare) not in {_norm(p) for p in PROPER_TERMS}
            and all(w[0].isupper() for w in content)
            and not all(w.isupper() or re.match(r"^[A-Z]{2,}", w) for w in content[1:])):
        out.append("headword is in title case (use sentence case)")
    return out


def definition_problems(term: str, definition: str) -> list[str]:
    """Reasons the text is not a definition of the term (empty list: it may be one)."""
    d = re.sub(r"\s+", " ", (definition or "")).strip()
    if not d:
        return ["no definition"]
    out = []
    body = d.rstrip(".!…").rstrip()
    words = _words(d)
    if "?" in d:
        out.append("definition is a question")
    if d.endswith(":") or d.endswith(":.") or LEAD_IN_ENDINGS.search(body):
        out.append("definition stops where a list or clause should follow (cut off)")
    if d.endswith("…") or d.endswith("..."):
        out.append("definition is cut off")
    if REQUIREMENT_WORDS.search(d):
        out.append("definition is a requirement (MUST/SHOULD), not a definition")
    if words and words[0].lower() in IMPERATIVE_VERBS:
        out.append("definition is an instruction (starts with a verb)")
    elif re.match(r"^\s*(?:[-*+]|\d+[.)])\s", d):
        out.append("definition is a list item")
    else:
        verb = clause_verb(d)
        if verb:
            out.append(f"definition is a sentence ('{verb}'), not a noun phrase describing the term")
    if len(words) < 4:
        out.append("definition is too short to define anything")
    parts = [p.strip() for p in re.split(r",|;|\bor\b|\band\b", body) if p.strip()]
    if len(parts) >= 3 and all(len(p.split()) <= 3 for p in parts) and not re.search(
            r"\b(is|are|means|refers|describes|covers|happens|occurs)\b", body, re.I):
        out.append("definition is a list of values, not a definition")
    # "A declaration is the publisher's own claim" / "Declarations are ..." for "Declaration"
    tn = _norm(re.sub(r"\s*\(.*?\)", "", term or ""))
    if tn:
        lead = re.sub(r"^(an?|the)\s+", "", _norm(d))
        if lead == tn or lead.startswith(tn + " "):
            out.append("definition restates the term (write it as a noun phrase without the term)")
    return out


def glossary_entry_problems(term: str, definition: str) -> list[str]:
    """Every reason "**term**: definition" is not a well-formed glossary entry.

    An empty list means only that the entry passed this form check; it still needs a person's
    review before it is filed.
    """
    return term_problems(term) + definition_problems(term, definition)


if __name__ == "__main__":
    import sys

    if len(sys.argv) != 3:
        sys.exit('usage: glossary_form.py "Term" "Definition."')
    probs = glossary_entry_problems(sys.argv[1], sys.argv[2])
    print("\n".join(probs) if probs else "passes the form check (still needs a co-editor's review)")
    sys.exit(1 if probs else 0)
