# DP Glossaries for Version 1.1: Design Note

**Status:** agreed direction (owner, 2026-11-09; Glossary tab approval revised 2026-12-05), prototype built. Drafts for all 24 chapters regenerated 2026-12-05. Nothing here touches Version 1.0 content, Gov Hub production or the published book.
**Scope:** a glossary at the end of each chapter (DP1–DP24), plus a composite DP glossary at the end of the book.
**Prototype:** `scripts/dp_glossary_draft.py` → sample output in `docs/glossary-1.1-draft/`.

The book already sets the rules for this. DP10 §5.5 calls a shared glossary "coordination infrastructure". DP23 §5.3 says glossaries are "governed objects: versioned, attributable, forkable, and capable of holding plural or disputed entries." This design applies those rules to the book itself.

---

## 1. Where glossaries live

**Each chapter's glossary is part of the chapter's own Gov Hub document**: a `## Glossary` section at the end of the chapter, in the 1.1 revision. There is no separate document. The composite is **generated** from those sections and cached. Nobody edits it by hand.

```
Gov Hub chapter (same ML-Draft)
  … chapter body …
  ## Glossary                      ◄── Glossary tab on the collab page: add / edit / delete
  **Term**: Definition.                 (each change is a proposal on the chapter,
  **Term**: Definition.                  approved by co-editors, as with the MTP tab)
        │
        │  chapter-passages API (public)
        ▼
dp_glossary_draft.py --if-changed   ──► composite glossary (markdown + JSON), cached by hash
        │                                rebuilt when a chapter revision is published
        ▼
Book: chapter glossaries come with the chapter text; the composite goes in the back matter
```

Why this works:
- **Glossary edits don't affect 1.0.** 1.1 is a new revision of each chapter anyway. Glossary proposals can be made and left pending until 1.1 opens; nothing is posted until the owner says so. During the freeze, only steering acts, as usual.
- **One source of truth.** The term, its definition and its approval history live with the chapter they explain. The book build needs nothing new for per-chapter glossaries, because they arrive with the chapter text.
- **There's already a pattern for the tab.** The MTP tab on the collab page (`WorkgroupMtpPanel.tsx`, `api/workgroups/[id]/mtp/route.ts`) reads the current MTP from the chapter's passages and writes changes as Gov Hub proposals on the same draft. The Glossary tab works the same way.

### Section format

The section goes at the very end of the chapter, after the closing section. The heading is unnumbered, so section numbering and cross-references are unchanged. Each term is **one passage**, so adding, editing or deleting a term is a one-passage proposal:

```
## Glossary

**Bridge tolls**: Cross-system transfers incur hidden fees or spreads that discourage movement.

**Interoperability**: Identity, data, value, governance and participation can move across systems without losing integrity, meaning, enforceability or legitimacy. *See also:* Asymmetric interoperability, Interoperability theater.
```

- **Order:** alphabetical, ignoring case and leading punctuation. This is the default in each chapter and in the composite.
- **Fields shown in the book:** the term, a plain-language definition, and an optional *See also*. Who wrote and approved each entry is recorded in the proposal history, not in the text.
- **Size:** 10–25 terms per chapter. Include terms the chapter introduces or uses in its own way, and leave out ordinary words used in their ordinary sense.

## 2. The Glossary tab (collab page)

The Glossary tab is a new tab next to MTP, Review and Co-editing on `desirableproperties.org/workgroups/<slug>`.

| Action | Who | What happens in Gov Hub |
|---|---|---|
| View | Anyone (public, like the chapter) | Reads the `## Glossary` section from chapter-passages, sorted alphabetically |
| Add a term | Members | A proposal that inserts the term at its alphabetical position (creating the `## Glossary` heading if it is the first term) |
| Edit a term | Members | A proposal that replaces that term's passage |
| Delete a term | Members | A proposal that removes that term's passage (soft: the history keeps it) |
| Approve / decline | Co-editors (steering only during the freeze) | The same approval as any chapter proposal, with a note |
| Seed from draft | Coordinator | Imports the generator's candidates as pending proposals, one per term, grouped in the chapter's glossary bundle |
| Approve all | Co-editors | Approves every pending term in the bundle at once (see below) |

### One proposal per term, approved as a bundle (owner, 2026-12-05)

Every glossary item is its own proposal on the chapter, so each term keeps its own author, discussion and history. The pending items for a chapter are grouped into **one glossary bundle** shown on that chapter's Glossary tab. Co-editors can approve the whole bundle in one action, or approve, edit or decline single items first and then approve the rest together. Approving the bundle inserts each accepted term at its alphabetical place in the `## Glossary` section.

**As built (6 Dec):** Gov Hub has a patch mode `glossary_term` (`services/dp_glossary.py`). An add has `## Glossary` as its original text, an edit the term's current passage, a removal an empty proposed text. Applying one re-sorts the section, so the order of approvals doesn't matter. The bundle is simply the chapter's pending `glossary_term` proposals (no new table); "Approve all" on the tab sends the normal approval for each one, so the usual gate applies to every term (both co-editors, or two agreeing steering votes after the freeze). Glossary proposals are left out of the Review tab, which links to the Glossary tab instead. Seeding: Gov Hub `scripts/create_glossary_bundles.py <this folder>` (dry run by default; `--create --author bridgitdao`) files one proposal per term from the `dpN-glossary-block.md` files, skipping terms already in the chapter or already proposed. **Blocks are candidates, not definitions.** Every entry is a machine-extracted candidate, not reviewed: it needs a co-editor's wording, and a person must review the block before anything is filed. The 6 Dec filing skipped that step and about 300 of its 444 chapter entries were wrong (step names, example labels, schema fields, action items, "X vs. Y" pairs, questions, cut-off definitions, definitions that restate the term, MUST/SHOULD requirements). The seeding script now refuses entries that fail the form check unless it is run with `--allow-unreviewed`, and its proposals say "Machine-extracted candidate, not reviewed" instead of calling the text a verbatim definition.

The tab also shows **pending glossary proposals** (as the MTP tab shows its history) and a **"Defined elsewhere"** hint. When a term the workgroup adds already exists in another chapter's glossary, the tab shows that wording, so the two chapters can agree on it or clearly mark how their meanings differ.

The tab is `challenge-site/src/components/workgroup/WorkgroupGlossaryPanel.tsx`. Not built yet: the "Defined elsewhere" hint, and the Glossary tab for the front-matter terms. **Decided 7 Dec:** the front-matter glossary is a Glossary section at the end of the Introduction (seeded with `--front-matter <Introduction ref>`).

## 3. How terms are chosen and defined

**First pass (automated).** The generator scans the chapter body (never its own `## Glossary` section) for the defining patterns the chapters already use:

| Signal | Example | Weight |
|---|---|---|
| `**Term:** definition` and `- **Term**: definition` | DP1 §2.2 "**Synthetic scale**: Bots, sockpuppets…" | strong |
| Subsection heading with a one-line gloss | DP7 §3.2 "Semantic collapse / Objects move but lose meaning." | strong |
| "Definition of X" section | DP1 §7.1 Sociotechnical zones | strong |
| Acronym expansion | "Model Context Protocols (MCP)" | strong |
| Definitional sentence ("X refers to…", "A reality anchor is an…") | DP1 §7.4 Proof of humanity | strong |
| Named failure modes under *Threats and Failure Modes* | DP14 §3.2 Explainability theater | medium |
| Book-wide vocabulary from DP10 §5.5 (meta-layer, zone, overlay, smart tag, presence, credential…) | — | medium |
| Bold emphasis with a sentence of context | DP14 "**epistemic drift**" | weak |

Candidates are ranked by how explicit the definition is, how often the chapter uses the term, and how many other chapters use it. The top 30 are kept, with at most 4 from any one section.

**Definitions (human).** Drafts are **lifted from the chapter text, with section references, not invented**. Lifted text is evidence of how the chapter uses a term, not a definition: verbatim does not mean correct. The generator writes two files per chapter:
- `dpN-glossary-block.md`: machine-extracted candidates for the `## Glossary` section, in alphabetical order. An entry goes in only if the chapter defines it explicitly, it was not lifted from a list item, table row, numbered step, section heading or a list of mechanisms, measures or questions, and it passes the form check in `scripts/glossary_form.py` (no step or action names, example labels, schema fields, "vs." pairs, questions, cut-off or term-restating definitions, MUST/SHOULD requirements, sentences in place of a noun phrase, or title-case headwords). None of it is reviewed: "Seed from draft" imports these only after a person has reviewed and reworded them.
- `dpN-glossary.md`: a review sheet listing every candidate with its source section and the other chapters that use it. *Usage in context* entries have no definition yet and need a co-editor to write one before they can be proposed. Once the chapter has a glossary, the sheet lists only candidates not already in it.

Co-editors rewrite each lifted sentence into a plain-language definition: one or two sentences that need no other glossary term to understand (DP10 §2 warns against glossaries that explain jargon with more jargon). An optional assisted pass, where an LLM drafts plain-language wording labelled as machine-drafted, is possible but needs the owner's approval and isn't in the prototype.

## 4. The composite glossary

**Inputs.** For each chapter, the generator uses that chapter's `## Glossary` section if it has one. Until it does, it falls back to the chapter's machine draft. The composite's header lists which chapters came from which source. Once every chapter has a section, the composite is built from approved text only.

**Caching.** `composite-glossary.json` records a hash of each chapter's glossary input. Run with `--if-changed`, the generator does nothing unless a chapter's glossary changed. That makes it cheap to run as a hook when a chapter is published, the same way the ML-REQ regen runs. The cached markdown and JSON are what the book's back matter and the reader load.

**Merging** (alphabetical; one entry per term):
- **Same term, same meaning:** shown once. The *home chapter* supplies the wording. The home is the chapter whose title names the term (Interoperability → DP7), otherwise the chapter with the most explicit definition.
- **Same term, different meanings:** shown once, with each chapter's meaning listed under it and labelled by DP ("DP1: …", "DP8: …"). It also goes on a short **"defined differently"** list for the glossary steward.
- **Used across the book but defined nowhere:** listed under **"needs a definition"**, with a proposed home chapter.

The composite is merge-only: nothing it does writes back to a chapter. If two chapters should agree on wording, that's a glossary proposal in one or both chapters, approved by their co-editors. A disagreement that isn't resolved in time is published as is, with both meanings shown. Quietly picking one is the "glossary capture" failure mode DP23 warns about.

## 5. What the prototype found (run of 2026-11-09, all 24 chapters, drafts only)

*Rerun 2026-12-05 on the text synced 21 Nov: 542 terms, 447 block entries across the 24 blocks, 5 divergent, 104 used but never defined (23 in 3+ chapters). Most of those 447 entries fail the form check added after the 6 Dec filing; see `docs/glossary-1.1-draft/README.md`.*

- **533 candidate terms** across the book (154 used in 2+ chapters, 102 in 3+). A reviewed composite should land around 150–250 terms.
- **Defined differently in two chapters:** *Extraction loops* (DP17, DP20), *Interoperability* (DP7, DP8), *Policy–execution gap* (DP13, DP15), *Semantic drift* (DP1, DP5), *Steward capture* (DP8, DP23), *Provenance* (DP10, DP11). The *Provenance* one is a false positive from DP10's list of term-object fields.
- **Core vocabulary used in 3+ chapters but defined nowhere:** meta-layer, Metaweb, Overweb, ML-Draft, ML-RFC, credential, reputation, presence, steward, smart tag, bridge, rough consensus, Sybil, consent stack, policy objects, feedback loops, governance loops. These need an owner (see §7).
- **Chapters with few explicit definitions** (DP3, DP4, DP5, DP6, DP9, DP22) will need more co-editor writing.

## 6. Running the prototype

```bash
# all chapters: review sheets, candidate blocks (form-checked, not reviewed), and the composite
python3 scripts/dp_glossary_draft.py --out docs/glossary-1.1-draft --cache /tmp/dp-glossary-cache

# a few chapters (the composite is still built from all 24)
python3 scripts/dp_glossary_draft.py --chapters DP1,DP7,DP14 --out docs/glossary-1.1-draft

# rebuild the composite only if a chapter's glossary changed (for a publish hook)
python3 scripts/dp_glossary_draft.py --out docs/glossary-1.1-draft --if-changed
```

The script is read-only against Gov Hub: it uses only the public `workgroups` and `chapter-passages` APIs and writes local files.

## 7. Still open

1. ~~Book-wide terms with no home chapter.~~ **Decided 6 Dec:** the front matter gets its own glossary (`frontmatter-glossary-block.md`) for Meta-Layer, Metaweb, Overweb, ML-Draft, ML-RFC and Rough consensus. Other widely used terms get a home DP (for example Sybil in DP1).
2. **Who handles "defined differently" cases:** the steering group, or an appointed glossary steward.
3. **The 1.1 schedule** for seeding and reviewing glossaries. No dates are proposed here.
4. ~~Whether to allow an assisted pass.~~ **Decided 6 Dec:** yes, for terms the chapters use but never define, and for conflicts the chapters' own wording can't settle. Such definitions are kept in `glossary-1.1-draft/glossary-rulings.json`, list the passages they draw on, and are labelled *machine-drafted* in the composite until co-editors approve their own wording.

Not covered here: Version 1.2 images (a separate effort); translating glossary entries (DP23; the JSON has a `translations` field ready).
