# Rights chapter: drafting notes

Companion to `RIGHTS-CHAPTER-DRAFT.md`. Draft r00 went on Gov Hub on 30 Nov at the owner's request, as **ML-Draft-058** (https://interfacehub.net/doc/draft/ML-Draft-058/read/; same number on dev :8001). It is filed like the Introduction: Meta-Layer layer, no workgroup, category policy, authors "MetaLayer Community", submitter the account that filed DP24. It is on no book rail yet, and no pad or proposal has been opened. Edits from here are proposals against ML-Draft-058.

## 1. What was checked before drafting

- **No earlier draft exists.** The "Desirable Properties #1" session received the instruction "Create a proposed Rights chapter placed after the Introduction and before DP1". Its transcript shows only that instruction (it came from the pasted brief) and later references to "a line in the Rights chapter draft" as a future destination. No branch, PR, file or Gov Hub document holds a Rights draft. This draft therefore starts fresh.
- **The Introduction is ML-Draft-026, not ML-Draft-037.** The task named ML-Draft-037 for voice and placement. On Gov Hub, ML-Draft-037 is the Introduction to *The Metaweb* (the ant on the page, the web cake). The Layered Web's Introduction is ML-Draft-026, "The Desirable Properties of a Meta-Layer". `desirableproperties-book/json/sources-sat.json` confirms this: rail `ml-draft-026` (label "Introduction") sits directly before `dp01`. The draft follows 026's voice: a "Purpose of This Chapter" opening, numbered bold sections, and text that is non-normative but precise. It goes in the new rail between `ml-draft-026` and `dp01`.
- **The Metaweb Charter (ML-Draft-029) is now cached and checked.** It first returned 503 on Gov Hub because ordinals.com refuses server-side fetches and there was no kept copy. On 30 Nov, the inscription text (`000d2995…3df1i0`, text/plain) was fetched from the UniSat content mirror and run through `scripts/cache_ordinal_text.py`. The `content_hash` check matched, so the copy was kept with `--apply` on both dev (this box) and production (box1, `gov-hub-prod`). `govhub_read_document` now returns it on production. The chapter has been checked against it (section 2a).
- **DP1–DP24 were read in full on production Gov Hub** (approved text). Two read-only subagents extracted section headings and relevant passages. I checked every § reference in the draft against the actual headings.

## 2. Sources used, per right

| Right | Chapter 12 source | DPs and sections cited | Other |
|---|---|---|---|
| Privacy | "Privacy" | DP4 §4, §5.1–5.3, §5.5, §6.2, §12; DP1 §4, §7.4, §9.2; DP6 §5.4; DP15 §7.5; DP18 §7; DP21 §5.7; DP24 §6.5 | GDPR, CCPA, UDHR Art. 12 (named in §1.3 only) |
| Security | "Security" | DP24 §4, §5.1, §5.2; DP15 §4, §6, §15; DP1 §6.2, §8; DP5 §21.6; DP11 §5.6; DP13 §6.1; DP16/DP17 (funding) | |
| Data Sovereignty | "Data Sovereignty" | DP4 §4, §5.4, §5.9, §6.1; DP2 §9.3, §11; DP7 §4, §9.8; DP18 §8.2; DP20 §5.8, §10.3, §12; DP23 §23.9 | |
| Cognitive Freedom | "Cognitive Freedom" | DP2 §8.4, §10.1; DP11 §3.4, §3.6, §5.12; DP13 §4, §6.9; DP14 §5.11.4; DP19 §16; DP21 §3.12, §12; DP6 §3.2; DP10 §5.4, §5.11 | UDHR Art. 18 (named in §1.3) |
| Context | "Context"; Introduction §5.2 | DP4 §3.10, §6.2; DP2 §7.1; DP8 §5.2; DP14 §5.10; DP15 §7; DP18 §5.6, §5.13; DP22 §5.2; DP23 §4.1.3; DP24 §19 | |
| Safety | "Safety" | DP1 §3, §7, §9.4, §16.4; DP8 §9.9, §11.5, §12.4; DP3 §3.6, §5.4; DP2 §6.4; DP13 §6.1, §14; DP18 §5.10; DP21 §5.15, §13.10; DP24 §4, §5.6 | |
| Transparency | "Transparency"; "Radical Transparency" cornerstone | DP14 §4, §5.1–5.11, §12, §14.3; DP1 §10, §11.1; DP8 §3.6, §9.8, §12.1; DP11 §10.7; DP12 §11.8; DP13 §9; DP15 §8; DP2 §9.7; DP23 §4.1.6 | |
| Free Speech | "Free Speech" | DP3 §5.11; DP18 §3.7, §5.10; DP22 §30.3; DP12 §10.2, §10.3, §10.7; DP1 §7.3; DP15 §3.11, §8; DP19 §9; DP13 §13; DP24 §9.5; DP8 §11.3; DP23 §21.2 | UDHR Art. 19, ICCPR Art. 19 (named in §1.3) |
| Expression | "Expression" | DP23 §4.1.1, §4.1.2; DP22 §16.2, §30.12; DP21 §12; DP1 §9.2; DP2 §11.2; DP9 §11.2; DP19 §5.7, §16; DP20 §10.3; DP24 §8.4 | |
| Presence | "Presence" | DP2 §7, §7.1, §7.2; DP5 §6.2, §24; DP22 §16.2; DP18 §14; DP19 §10.2; DP23 §4.1.8, §11.3; DP24 §7.2 | |

Sections 4 to 6 draw on DP1 §9.2, DP3 §5.11, DP14 §12, DP4 §6.2, DP2 §7 and DP22 §16.2 (where rights meet). The process in section 6 comes from the 15 Nov owner rulings (`docs/LAYERED-WEB-BRIEF.md`, Tension 1), the 16 Nov ballot (the 60% / 50–60% two-tier rule) and the 23 Nov ballot (quorum: 25% of the voting body for pilot ballots), all recorded in `changelog.json`.

## 2a. Check against the Metaweb Charter (ML-Draft-029)

The Charter is the Meta-Layer Guild's stewardship charter: a preamble, Articles I–XIII, a closing declaration and a glossary. It has no list of rights and no amendment rule for book chapters. **Nothing in the chapter conflicts with it.** It does name, approve or define several things the chapter now relies on:

| Charter | What it says | Change made in the chapter |
|---|---|---|
| Glossary, "Cognitive Freedom" | "The right and capacity of individuals and communities to perceive, interpret, deliberate, and form beliefs without covert manipulation, coercive behavioral engineering, or opaque informational control." This is the only place in approved text that defines one of the ten rights *as a right*. | Quoted in §3.4's statement. Added an open question about communities, since the definition covers them. |
| Art. X, Art. XII | Rejects "invisible synthetic influence", "covert persuasion", "surveillance capitalism" and "exploitative engagement architectures". | Cited under §3.4 Carried by. |
| Glossary, "Contextual Integrity" | Information, identity, trust and interactions "should remain appropriate to their social, cultural, and situational context". | Quoted in §3.5 and cited under Carried by. |
| Art. II | "No single institution, corporation, or state should possess unilateral authority over humanity's shared cognitive infrastructure." | Used in §1.2 and §3.8 (Free Speech). |
| Art. VI | DPs are "constitutional guidance"; "no implementation will perfectly satisfy all DPs simultaneously"; the Guild should "identify tensions and tradeoffs among DPs". | Used in §1.2. Supports the honest markers and §4 (where rights meet). |
| Art. V | "No governance framework, desirable property set, or standards architecture shall be treated as permanently complete"; "historical preservation of decisions and debates". | Quoted in §6 (how the chapter changes). |
| Glossary, "Presence" | "The visible or contextual manifestation of participants, communities, or agents". | §3.10 open question: the chapter treats presence as a right of people, and the presence of agents as a transparency matter. |
| Closing Declaration | Aligned with "dignity, freedom, wisdom, and the flourishing of life". | Closing line of §7. The draft never said "dignity" before. The Charter uses it five times. |
| Art. XI | "Planetary coordination requires planetary participation"; multilingual participation. | No change. Strengthens the case for *Participation regardless of language* as a candidate right (section 4). |
| Art. VII | Governance that is forkable, with subsidiarity and local autonomy. | No change. Strengthens the case for *Exit* as a candidate right (section 4). |

Two points for the owner (added to section 5 as decisions 9 and 10):
- **"Foundation" wording.** The Charter calls the DPs "foundational guidance"; the 15 Nov ruling calls rights "the foundation of what we collectively want". The two fit together (rights are the foundation of the *why*, the DPs are the foundational *how*), but a reader may notice both uses of "foundation".
- **Who stewards.** The Charter names the Meta-Layer Guild as the steward of the DPs (Art. VI). The chapter's §6 names the DP Council, with steering acting for it until the council is seated, as the screening body. The Charter allows councils (Art. VIII), so there is no conflict. Should §6 mention the Guild?

## 3. What changed from Chapter 12, and why

The rule, from `metaweb-book/docs/second-edition-plan.md` and owner ruling 4: cite Chapter 12 as history, do not inherit its overclaims, and mark each right as secured by interface design, by community governance, or as an aspiration. The verbatim Chapter 12 text stays in *The Metaweb*. The chapter quotes only short phrases from it.

| Chapter 12 claim | In this draft | Why |
|---|---|---|
| "You have rights on the Overweb. You don't have rights on Today's Web." | Quoted as history. §1.3 says rights in law exist, and that rights above the page sit alongside them. | Overclaim named in the second-edition plan (GDPR, CCPA, DSA). |
| "On Today's Web, you have no privacy." | Dropped; contrasted with data-protection law instead. | Same. |
| "The Overweb cannot doxx you or even supply your identity to authorities." | Dropped. Privacy is distinguished from anonymity (DP1 §9.2, DP4 §12). | No system can promise it. The DPs explicitly reject "privacy absolutism". |
| Security "much higher" because built on blockchain cryptography | Dropped; security is "shown, not assumed". | Comparative technical claim; the DPs put security in structure (DP24, DP15), not in a technology. |
| Monetize data through cooperatives; UBI programs | Kept as an explicit aspiration with no DP carrier (gap 4 below). | No DP carries it. |
| "You control the algorithm, not vice versa"; smart filter | Recast: influence must be visible and refusable. Marked mostly aspiration. | Describes the direction, not the current state. |
| "Unfettered access to deep layers of context" | "Context is a digital birthright" kept; access is governed. | Some context (private, protected or sacred knowledge) is not everyone's (DP20 §10.3). |
| "Everyone you encounter is a real person in good standing"; one primary account; disinformation "stays with the person's primary account forever" | Dropped. Zones may require proof of humanity; accountability travels. | Proof of unique humanity does not exist yet (brief, Tension 6). Permanent attachment conflicts with DP18 §14 (repair) and DP22 attenuation. |
| AI agents logging communications "on a blockchain"; Shapiro's heuristics | Dropped; replaced by DP13 containment and DP11 transparency. | Flagged in the second-edition plan; the DPs carry the substance. |
| "You fully understand the algorithms"; all algorithms open source | Recast as epistemic integrity (DP14): "may simplify, but must not mislead". | Overclaim. |
| Free speech "modeled after the First Amendment of the US Constitution" | Replaced by the international framing (UDHR / ICCPR Art. 19), with visible, contestable community rules. | A cross-jurisdiction layer cannot adopt one country's law. DP3 §5.11 takes this position. |
| Overweb "zero-tolerance policy", enforcement by the Web4 Foundation | Dropped; rules belong to each community and must be visible and contestable. | No written Overweb Agreement exists (second-edition plan D6). The DPs make the layer, not a foundation, the scope. |
| Scope: "the Overweb" (one DAO's space) | Scope: the Meta-Layer; any community may adopt the rights. | The DP book is about the Meta-Layer as a whole. |
| Presence: "one day, your avatar will walk on webpages" | Co-presence on a page marked as aspiration; control over visibility marked as design. | Partly carried (DP2 §7), partly not (gap 2). |

No date is given for Chapter 12 or *The Metaweb*. "2024" does not appear anywhere (ruling 4: confirm the year first).

The ten rights keep Chapter 12's order and names. The cornerstones that duplicate rights (Radical Transparency / Transparency, Contextual Relevance / Context) are folded into those rights, as the second-edition plan recommends.

## 4. Gaps: rights no DP fully carries

1. **Free Speech across communities.** Only DP3 §5.11 names freedom of expression. Other DPs protect unpopular views (DP18), dissent (DP22) and appeal (DP12) inside a community. No property protects a speaker who has been excluded from every relevant community, or sets a floor for speech that no zone may go below. Several DPs add friction to reach (DP8 §11.3, DP15 §8, DP12 §10.3, DP23 §21.2). This is the thinnest right.
2. **Presence as co-presence on a page.** DP2 §7 carries control over visibility. Being seen and meeting others on the same page, the heart of Chapter 12's Presence, has no property. DP19's "presence" is the Meta-Layer's public presence, not a person's. The naming collision may confuse readers.
3. **Context against site-owner opt-out.** DP24 §19 leaves open whether sites may opt out of annotation. That decides how far Context and Expression reach.
4. **Sharing in the value of one's data.** Chapter 12's data cooperatives and income programs have no DP. DP20 covers collective ownership, and DP17 bans surveillance revenue, but neither gives an individual a right to value from their data.
5. **A floor for Privacy and Safety across zones.** Both are zone-scoped by design (DP1 §7, DP4 §5.7). No DP says what no zone may go below. The draft raises this as an open question.
6. **Cognitive Freedom as testable.** The DPs ban dark patterns and require labels, but give no test for manipulation.

Candidate rights that the DPs carry strongly but Chapter 12 did not name: **Exit** (DP1 §16.4, DP2 §11, DP7 §9.8, DP20 §5.5), **Contestability / due process** (DP1 §10, DP12 §10.7, DP14 §12, which lists "access, correction, objection, appeal, and human review"), **Repair** (DP18 §14) and **Participation regardless of language** (DP23 §28). The draft does not add them; that is an owner decision (below).

## 5. Open owner decisions

1. **Title.** Draft: "Rights: The Why Beneath the Properties". Alternatives: "Rights", "The Rights Above the Page", "Rights as Foundation". The brief notes that chapter titles are part of what is voted on.
2. **Add rights beyond Chapter 12's ten?** Exit and Contestability are the strongest candidates (see section 4). Adding them makes the chapter less a continuation of Chapter 12 and more a DP-native list.
3. **Markers.** Check each marker, especially Privacy and Security as "secured by interface design" (given no conformance testing exists), and Free Speech as "community governance, partly aspiration".
4. **The Introduction's "begin with trust".** ML-Draft-026 §11 and §12 say "What follows begins with trust". With Rights placed before DP1, that sentence still reads true (the *how* begins with trust), and §1.4 of the draft says so. The alternative is a small patch to 026 §12 in Version 1.1.
5. **Sections 4 and 5.** "No right automatically overrides a property" applies the 15 Nov ruling (no retroactive gate). Rights Impact Assessments are optional, and who could make them required is left open. Confirm both.
6. **Quorum wording.** Section 6 says the community chose 25% of the voting body for pilot ballots (23 Nov ballot, 6 voters, no quorum applied to that ballot). Is a pilot setting right for a book chapter's amendment rule, or should the text only say "the quorum the community sets"?
7. **Legal references.** §1.3 names GDPR, California privacy law, the DSA, UDHR Art. 12/18/19 and ICCPR Art. 19 without citations. Add notes, or keep the chapter free of legal citations?
8. **Chapter 12 quotes.** Short phrases are quoted. Should the full Chapter 12 Bill of Rights text appear as an appendix to this chapter (ruling 4: "Chapter 12, verbatim, as history")? Alternatively it can be linked to its inscription or to Gov Hub ML-Draft-049, which holds *The Metaweb* Chapter 12. I did not compare ML-Draft-049's text with `ch12.htm`.
9. **"Foundation" used twice.** Rights are "the foundation" (ruling 5); the Charter calls the DPs "foundational guidance". Keep both, or reword one (section 2a)?
10. **Mention the Meta-Layer Guild in §6?** The Charter names it as the DPs' steward (section 2a).

## 6. Timing to the 14 Dec freeze

The weekly cycle (from the 23 Nov session) is: a Monday meeting, then community review, then interim council screening closing Thursday 8:00 PM PT, then a 72-hour vote closing Sunday 8:00 PM PT. To be adopted before the Monday 14 Dec freeze, the chapter has to be on the **7 Dec** session:

| Date | Step |
|---|---|
| By Thu 3 Dec | Owner review of this draft; decisions in section 5 |
| Fri 4 to Sun 6 Dec | r01 edits filed as proposals against ML-Draft-058 (r00 went on Gov Hub on 30 Nov; on no rail) |
| Mon 7 Dec | Presented at the listening session; community review opens |
| Thu 10 Dec, 8:00 PM PT | Council screening closes |
| Sun 13 Dec, 8:00 PM PT | 72-hour vote closes; 60% to pass, quorum as set |
| Mon 14 Dec | Freeze. If adopted, add the rail between `ml-draft-026` and `dp01` in `sources-sat.json` / `viewer.htm`, and the edition record for 1.1 |

There is no slack. If owner review slips past about 4 Dec, the chapter misses 1.1 unless the freeze moves. A result between 50% and 60% ("stays open for review") also misses the freeze.

## 7. Edits filed on 6 Dec (proposals against ML-Draft-058)

Owner rule (6 Dec): book text never references Canopi's, or any product's, build state; when something is unfinished, describe the state of the field. The Safety line "Proof of unique humanity is still being built" came from the brief's Tension 6 (our own vote-counting roadmap) and broke that rule.

| Proposal id | Where | Change |
|---|---|---|
| c1af5c59 | §3.6 Safety | "still being built" replaced with the state of the field: no widely trusted method yet |
| 935a4986 | §3.10 Presence | dropped "and is still being built" |
| fc87531d | §2.2 | overclaims attributed to Chapter 12 of the first edition of *The Metaweb* |
| 87117201 | §2.1 | source named as the first edition of *The Metaweb* |
| 4ef4e1d4 | Note 1 | "first edition" added |
| 0bb51c1a | §6 | "The DP Council screens each proposal" (interim council is seated; filed from another thread) |

This file and the draft already show the text as it will read if these are accepted.
