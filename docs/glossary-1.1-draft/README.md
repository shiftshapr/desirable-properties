# DP Version 1.1 glossary drafts

Machine drafts for review, generated 5 December 2026 by `scripts/dp_glossary_draft.py` from the chapter text as synced from Gov Hub on 21 November (desirable-properties `91e7f028`). Nothing here has been proposed to Gov Hub yet. How this is meant to work is in [`docs/DP-GLOSSARY-1.1-DESIGN.md`](../DP-GLOSSARY-1.1-DESIGN.md).

**Nothing in this folder is a reviewed definition.** Every entry is a machine-extracted candidate, not reviewed: it needs a co-editor's wording. Text lifted word for word from a chapter is not a definition just because it is verbatim. Review of the 444 chapter entries filed to Gov Hub on 6 December found about 300 of them wrong: step names ("Attach provenance"), example labels ("Voice example"), schema fields ("Learnerid"), action items ("Define reporting formats"), "X vs. Y" tension pairs, open questions, definitions cut off before a list ("Appropriate safeguards may include."), definitions that restate the term, MUST/SHOULD requirements and title-case headwords.

Since then the generator only puts an entry in a block when it passes a form check (`scripts/glossary_form.py`) and was not lifted from a list item, table row, numbered step, section heading or a list of mechanisms, measures or questions. Everything else stays on the review sheet as *Needs a definition*, with the reasons. Even an entry that passes is only a candidate: a person reviews and rewords each one before it is filed. The blocks open with a comment saying so, and Gov Hub's seeding script refuses to file entries that fail the same check (once its matching change in interface-gov-hub is merged).

**The block files committed here are from the 5 December run, before that check.** Do not file them. Regenerated from the chapter text synced to this repo (17 Dec), the chapter blocks hold 1 candidate in all (DP22, Reality anchors) and the front-matter block its 6 machine-drafted terms; the rest are on the sheets for co-editors to define.

## Files

- `dpN-glossary-block.md`: machine-extracted candidates for the chapter's `## Glossary` section, in alphabetical order: only entries that passed the form check. Not reviewed. A co-editor rewords and approves each one before it seeds the chapter's glossary bundle on its Glossary tab.
- `dpN-glossary.md`: the review sheet. Every candidate is listed with its section, its source, the other chapters that use it, and accept/edit/drop boxes. *Needs a definition* entries say why they were kept out of the block and need a definition written before they can be proposed.
- `frontmatter-glossary-block.md`: a glossary for the front matter holding the book-wide terms (Meta-Layer, Metaweb, Overweb, ML-Draft, ML-RFC, Rough consensus). **All six definitions are machine-drafted** and need co-editor review before they are proposed.
- `glossary-rulings.json`: the owner's rulings and the machine-drafted definitions, which the generator applies on top of the chapter drafts. Edit wording here until co-editors approve it in a chapter.
- `composite-glossary.md` / `.json`: the composite for the back of the book, merged from all 24 chapters. Never edit it by hand. The JSON follows the DP10 §5.5.1 term object.

## Terms per chapter in the 5 December files (block / candidates on the sheet)

These counts are for the committed files, made before the form check. Most of the block entries would not pass it.

| Chapter | Block | Sheet |
|---|---|---|
| DP1 | 17 | 30 |
| DP2 | 22 | 30 |
| DP3 | 10 | 25 |
| DP4 | 15 | 30 |
| DP5 | 12 | 30 |
| DP6 | 12 | 23 |
| DP7 | 16 | 28 |
| DP8 | 19 | 29 |
| DP9 | 12 | 26 |
| DP10 | 18 | 29 |
| DP11 | 25 | 29 |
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

The design aims for 10 to 25 terms per chapter. DP11, DP14 and DP17 are slightly over, which is fine (owner, 6 Dec). DP3, DP5, DP6, DP9 and DP22 have few explicit definitions, so co-editors will write more of theirs.

## Rulings and machine-drafted definitions (owner, 6 Dec 2026)

- **Terms two chapters defined differently.** Interoperability: DP8's entry was a rule, not a definition, so it is dropped and DP7's stands. Provenance: DP10's and DP11's entries were lists of fields, so they are dropped, and Provenance gets a drafted definition with DP15 as its home chapter. Semantic drift (DP1, DP5) and Policy–execution gap (DP13, DP15): one drafted book-wide definition, with each chapter's wording kept under it as that chapter's sense. Extraction loops: two qualified terms, *Extraction loops (revenue)* in DP17 and *Extraction loops (community value)* in DP20.
- **Terms used in 3 or more chapters but defined nowhere (23).** Each now has a machine-drafted definition with a home: six book-wide terms in the front-matter glossary, the rest in a DP chapter (Sybil in DP1, Bridge in DP7, Reputation in DP18 and so on). Each lists the passages it was drafted from. They are at the top of `composite-glossary.md` under "Machine-drafted definitions".
- Usage-only terms in just one or two chapters (81) are left for co-editors and appear as *needs definition* in the composite.

## Regenerate

```bash
# with access to interfacehub.net
python3 scripts/dp_glossary_draft.py --out docs/glossary-1.1-draft --cache /tmp/dp-glossary-cache
# without it, from the synced chapter text in this repo
python3 scripts/dp_glossary_cache_from_repo.py . /tmp/dp-glossary-cache
python3 scripts/dp_glossary_draft.py --out docs/glossary-1.1-draft --cache /tmp/dp-glossary-cache --offline
```
