# Applications chapter: drafting notes

Companion to `APPLICATIONS-CHAPTER-DRAFT.md` (draft r00, 8 Dec 2026). Not yet on Gov Hub; once the owner is happy with it, it can be filed like the Rights chapter (ML-Draft-058) and edited from there through proposals.

## 1. The mandate

- 30 Nov ballot question: "Should the book add a chapter of cross-DP use cases and pilot demonstrations, as examples of what becomes possible?" Passed 24 to 0 (`challenge-site/src/data/sessions/2026-11-30-results.json`). Read out at the 7 Dec session (`2026-12-07-record.json`, summary item 6).
- The host proposed it in the 30 Nov session (00:59:09) right after Laura Del Campo said her DP12 insert fits it ("a community outreach program where we turn these principles into practice"); the host said "your DP12 proposal would probably fit within that".
- Owner asked on 8 Dec for the chapter to cover Laura's civic prototype (owner called it Civic Branch), Micah's early warning, Canopi and the Overweb.

## 2. Sources, per application

| Application | Source |
|---|---|
| Early Warning (Micah Nyatindo) | 30 Nov transcript, his presentation (`listening-2026-11-30-transcript.json`); 7 Dec transcript, his proposal of it "as a case study for the appendix" (`listening-2026-12-07-transcript.json`). Option provenance: "Early Warning as a case study for the book" (proposed, no seconder) and "A small early warning pilot" (`option-provenance.ts`). The early warning pad the host mentioned was not found in the repos; not used. |
| Civic Branch (Laura Del Campo) | Her pending DP12 insert "Prototyping Community-Governed AI and Measuring Societal ROI", Gov Hub proposal `fde00b02` on ML-Draft-003 (DP12), filed from Canopi book insert `95c00ab8` (22 Oct). 30 Nov transcript for "community outreach program". |
| Canopi | Functional description only: sidebar via extension or site embed, notes on a page or anchored to a passage, reply/quote/bookmark/react, communities, badge counts, presence control, book patch/insert proposals (31 of DP12's 85 proposals say "Filed from Canopi book insert/patch"). "Stigmergy" and "partly asynchronous on purpose" are the host's words at 7 Dec (00:39:41). |
| Overweb | Front-matter glossary definition (`docs/glossary-1.1-draft/glossary-rulings.json`), About page path (properties → requirements → ADRs → Overweb), start-here "substrate for overlays, smart tags, presence, filters, meta-communities and governance", kickoff purpose (common identity space and security model, managing how AIs interact, lightweight and protocol-agnostic), Rights chapter §2.1 (Overweb Bill of Rights, first edition of *The Metaweb*). |

Every DP section cited was checked against the chapter headings in `desirableproperties-book/content/local/`.

## 2a. Overweb framing (owner, 10 Dec)

The Overweb is not an application. Call it the Overweb substrate: an overlay application environment, a commons above the webpage. Describe it through the DP-to-code circuit (DPs → ML-REQ → ML-ADR → code, community in the loop): the Overweb substrate draws on the properties according to the requirements the community sets, so the chapter lists no DP sections "it draws on" and it has no column in the section 6 table. Source for the circuit: `docs/DP-LOOP-OPS.md`, the start-here page, and the 7 Dec session (00:44:05).

## 3. Rules applied

- **No build state** (owner, 6 Dec). Canopi and Early Warning are described by what they do, never by how far along they are. Left out on purpose from Micah's talk: "working prototype", "every alert is simulated", "not connected to any live source", "a second version built with the public SDK". His pilot proposal is kept, since the chapter is for "pilot demonstrations".
- **Open questions only from proposers' text or the chapters.** Early Warning: Micah's three questions verbatim, plus his ask for agency introductions. Civic prototype: Laura's opening question and her unnamed "participating city" / "one clearly defined community challenge". Overweb and Canopi: DP19's naming question and DP24 §19's site-annotation question (chapter text), plus the 7 Dec "place to say what you are working on" (Lord M.E.G.A Zion 00:35:13; host agreed 00:41:22). No questions of my own.
- **Figures** in the food-1 book-diagram lexicon (same generator as `/mnt/project-files/book-diagrams/`; `figures/gen_apps.py`), labels only from the chapter and proposers' text.

## 4. Things to check before filing

1. **Laura's title is used** (owner, 8 Dec): section 5 is "Prototyping Community-Governed AI and Measuring Societal ROI", not "Civic Branch".
2. **Laura's full text received** (10 Dec, via the owner): `sources/del-campo-prototyping-community-governed-ai-full.txt`. Section 5 now quotes the ending and her "Building a Replicable Civic Ecosystem" section (new §5.4). Laura reviewed section 5 (email 11 Dec): accurate, happy to be named; asked to keep voluntary/accessible participation, evidence + privacy-respecting feedback + before/after comparison, and cohesion as trust across differences explicit; added DP19, DP20, DP22; city: initial prototype in California, but not fixed. All applied 13 Dec.
3. **Laura's DP12 insert is still pending.** DP12 §16 already carries similar pilot language (Sense/Recognize/Connect/Respond/Learn; "pilots should define the challenge, baseline…"). With the insert's substance in this chapter, co-editors could decline or shorten the DP12 insert with a pointer here, or keep both. Owner or co-editor call.
4. **Credit and consent.** Micah and Laura are named and quoted. Both spoke in public sessions, but neither has seen this text. Send each their section before the vote.
5. **Placement.** Drafted as the closing chapter after DP24. Micah said "appendix"; the ballot said "a chapter". Alternatives: an appendix, or a part between the Rights chapter and DP1.
6. **Title: decided** (owner, 10 Dec): "What Becomes Possible: Applications Across the Properties".
7. **Timing.** The freeze is Mon 14 Dec. The chapter was approved in principle by ballot; whether its text needs its own vote before the freeze, or goes to co-editors / the interim council like other 1.1 changes, is the owner's call.
