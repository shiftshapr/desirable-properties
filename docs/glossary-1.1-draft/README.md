# DP Version 1.1 glossary drafts

Machine drafts for review, generated 5 December 2026 by `scripts/dp_glossary_draft.py` from the chapter text as synced from Gov Hub on 21 November (desirable-properties `91e7f028`). Nothing here has been proposed to Gov Hub yet. How this is meant to work is in [`docs/DP-GLOSSARY-1.1-DESIGN.md`](../DP-GLOSSARY-1.1-DESIGN.md).

Every definition is lifted word for word from its chapter. A check found all 447 block definitions verbatim in the chapter text. Co-editors still need to rewrite each one in plain language.

## Files

- `dpN-glossary-block.md`: the chapter's `## Glossary` section, ready to propose. Explicitly defined terms only, in alphabetical order. These would seed the chapter's glossary bundle on its Glossary tab.
- `dpN-glossary.md`: the review sheet. Every candidate is listed with its section, its source, the other chapters that use it, and accept/edit/drop boxes. *Usage in context* entries need a definition written before they can be proposed.
- `composite-glossary.md` / `.json`: the composite for the back of the book, merged from all 24 chapters. Never edit it by hand. The JSON follows the DP10 §5.5.1 term object.

## Terms per chapter (ready-to-propose block / candidates on the sheet)

| Chapter | Block | Sheet |
|---|---|---|
| DP1 | 17 | 30 |
| DP2 | 22 | 30 |
| DP3 | 10 | 25 |
| DP4 | 15 | 30 |
| DP5 | 12 | 30 |
| DP6 | 12 | 23 |
| DP7 | 16 | 28 |
| DP8 | 20 | 30 |
| DP9 | 12 | 26 |
| DP10 | 19 | 30 |
| DP11 | 26 | 30 |
| DP12 | 19 | 30 |
| DP13 | 21 | 30 |
| DP14 | 27 | 30 |
| DP15 | 21 | 28 |
| DP16 | 25 | 30 |
| DP17 | 26 | 30 |
| DP18 | 18 | 30 |
| DP19 | 15 | 30 |
| DP20 | 21 | 30 |
| DP21 | 15 | 30 |
| DP22 | 12 | 30 |
| DP23 | 23 | 30 |
| DP24 | 23 | 30 |

The design aims for 10 to 25 terms per chapter. DP11, DP14 and DP17 are slightly over and need trimming. DP3, DP5, DP6, DP9 and DP22 have few explicit definitions, so co-editors will write more of theirs.

## Needs a decision

- **Defined differently in two chapters (5):** Extraction loops (DP17, DP20), Interoperability (DP7, DP8), Policy–execution gap (DP13, DP15), Semantic drift (DP1, DP5), Provenance (DP10, DP11; likely a false positive from DP10's term-object field list).
- **Used in 3 or more chapters but defined nowhere (23):** including Meta-layer, ML-Draft and ML-RFC (all 24 chapters), Reputation (21), Credential (16), Presence (14), Bridge (12) and Feedback loops (10). The full list, with a proposed home chapter for each, is at the top of `composite-glossary.md`. The design note §7 asks whether book-wide terms go in a front-matter glossary instead.

## Regenerate

```bash
# with access to interfacehub.net
python3 scripts/dp_glossary_draft.py --out docs/glossary-1.1-draft --cache /tmp/dp-glossary-cache
# without it, from the synced chapter text in this repo
python3 scripts/dp_glossary_cache_from_repo.py . /tmp/dp-glossary-cache
python3 scripts/dp_glossary_draft.py --out docs/glossary-1.1-draft --cache /tmp/dp-glossary-cache --offline
```
