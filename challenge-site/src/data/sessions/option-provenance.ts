import type { OptionProvenance } from '@/lib/sessions/option-provenance-core';

/**
 * Who proposed, seconded or supported each ballot option, and what became of it, for every listening session so far.
 *
 * Backfilled on 24 Nov 2026 by scripts/generate-option-provenance.mjs from the ballot definitions, the drafts, the
 * transcripts, the 20 Nov walk-through pad and the published 16 Nov results (2026-11-16-results.json), then checked
 * by hand. This file is now the source of truth: edit it directly. Each new session's draft adds its options here
 * (see "Option provenance" in ~/handoff/session-drafts/brief.md); scripts/option-provenance.test.mjs checks it.
 *
 * 30 Nov: the 23 Nov options carry their published outcomes (2026-11-23-results.json); the 30 Nov session added its
 * draft ballot, the decision in the room and the raised ideas by hand.
 * 7 Dec: the 30 Nov options carry their published outcomes (2026-11-30-results.json); the 7 Dec session added its draft
 * ballot, agenda proposals, the decision in the room and the raised ideas by hand.
 *
 * 14 Dec: the 7 Dec options carry their published outcomes (2026-12-07-results.json; question 3 was held back at
 * screening); the 14 Dec session added its draft ballot, the decision in the room and the raised ideas by hand.
 *
 * 21 Dec: the 14 Dec options carry their published outcomes (2026-12-14-results.json); the 21 Dec session added its
 * draft ballot, the decision in the room and the raised ideas by hand.
 *
 * 28 Dec: the 21 Dec options carry their published outcomes (2026-12-21-results.json: 17 voters, quorum 19, both
 * questions below quorum and carried on); 21 Dec question 1 is Phahsa's proposal (the host's correction of 22 Dec); the
 * 28 Dec session added its draft ballot (two carried-over questions and two new ones) and the raised ideas by hand.
 *
 * Real names only. Seconders need evidence; "support" means someone spoke for the option without seconding it.
 */
export const OPTION_PROVENANCE: readonly OptionProvenance[] = [
  {
    "id": "meta-governance-2026-11-16/q1/yes",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should the community run the weekly listen, draft, verify, screen and vote cycle as a four-session pilot and evaluate it afterward?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:06:06",
      "quote": "maybe we could do a four-session pilot"
    },
    "seconders": [
      {
        "name": "Benn Konsynski",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "meta-governance-2026-11-16",
          "at": "00:46:02",
          "quote": "You need that cadence. I agree."
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 20,
      "ballots": 24,
      "abstain": 3,
      "result": "passed"
    }
  },
  {
    "id": "meta-governance-2026-11-16/q1/no",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should the community run the weekly listen, draft, verify, screen and vote cycle as a four-session pilot and evaluate it afterward?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 1,
      "ballots": 24,
      "abstain": 3,
      "result": "passed"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q2/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q2",
    "questionN": 2,
    "questionText": "How long should the correction window be?",
    "option": "a",
    "optionLabel": "24 hours, with a notice email about 12 hours before it opens",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:46:59",
      "quote": "is 24 h enough to, you know, verify the draft"
    },
    "contributors": [
      {
        "name": "Joel Okomoli",
        "what": "the notice email about 12 hours ahead",
        "evidence": {
          "kind": "transcript",
          "session": "meta-governance-2026-11-16",
          "at": "01:25:50",
          "quote": "maybe a warning email first"
        }
      }
    ],
    "seconders": [
      {
        "name": "Stella Alvo",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "meta-governance-2026-11-16",
          "at": "00:47:33",
          "quote": "I think it’s a start."
        }
      }
    ],
    "status": "not_approved",
    "outcome": {
      "votes": 5,
      "ballots": 24,
      "abstain": 1,
      "result": "winner"
    }
  },
  {
    "id": "meta-governance-2026-11-16/q2/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q2",
    "questionN": 2,
    "questionText": "How long should the correction window be?",
    "option": "b",
    "optionLabel": "48 hours",
    "origin": "drafted",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "Not recorded: nobody named 48 hours for the correction window in the meeting. The host asked \"24 hours? Or do you want to…\" (00:46:59) and the draft added 48 hours as the alternative.",
    "status": "approved",
    "outcome": {
      "votes": 18,
      "ballots": 24,
      "abstain": 1,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q3/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q3",
    "questionN": 3,
    "questionText": "How long should a voting period last?",
    "option": "a",
    "optionLabel": "48 hours",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:38:18",
      "quote": "the community would vote over, say, 48 or 72 hour period"
    },
    "status": "not_approved",
    "outcome": {
      "votes": 3,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q3/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q3",
    "questionN": 3,
    "questionText": "How long should a voting period last?",
    "option": "b",
    "optionLabel": "72 hours",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:38:18",
      "quote": "the community would vote over, say, 48 or 72 hour period"
    },
    "status": "approved",
    "outcome": {
      "votes": 21,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q4/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q4",
    "questionN": 4,
    "questionText": "Which approval rule should community ballots use?",
    "option": "a",
    "optionLabel": "More than 50%",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:53:05",
      "quote": "I’m going to throw out 50%"
    },
    "status": "not_approved",
    "outcome": {
      "votes": 3,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q4/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q4",
    "questionN": 4,
    "questionText": "Which approval rule should community ballots use?",
    "option": "b",
    "optionLabel": "60%",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:51:16",
      "quote": "it could be 60%, could be 67%"
    },
    "status": "not_approved",
    "outcome": {
      "votes": 3,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q4/c",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q4",
    "questionN": 4,
    "questionText": "Which approval rule should community ballots use?",
    "option": "c",
    "optionLabel": "67%",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:51:16",
      "quote": "it could be 60%, could be 67%"
    },
    "status": "not_approved",
    "outcome": {
      "votes": 1,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q4/d",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q4",
    "questionN": 4,
    "questionText": "Which approval rule should community ballots use?",
    "option": "d",
    "optionLabel": "Two tiers: 50% keeps the item open for review, 60% or more passes it",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:53:35",
      "quote": "it would justify a reason to be held… capable for review"
    },
    "notes": "The host restated it as 50% keeping an item open and 60% to 70% moving it forward (00:55:24); Lord M.E.G.A Zion agreed (00:55:46). Named as in the Version 1.0 acknowledgements (his Zoom name).",
    "status": "approved",
    "outcome": {
      "votes": 11,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q4/e",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q4",
    "questionN": 4,
    "questionText": "Which approval rule should community ballots use?",
    "option": "e",
    "optionLabel": "Consent: an item passes unless someone raises a reasoned objection; if an objection cannot be resolved, seek full agreement; any decision can be reopened later",
    "origin": "participant",
    "proposer": "Gael Van Weyenbergh",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:55:58",
      "quote": "I think we should strive for consent"
    },
    "status": "not_approved",
    "outcome": {
      "votes": 6,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q5/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q5",
    "questionN": 5,
    "questionText": "What quorum should apply during the pilot?",
    "option": "a",
    "optionLabel": "No quorum",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:56:47",
      "quote": "Anyone have any thoughts on whether we should set a quorum?"
    },
    "notes": "No one answered when the host asked about quorum (00:56:47).",
    "status": "not_approved",
    "outcome": {
      "votes": 5,
      "ballots": 24,
      "abstain": 5,
      "result": "tie"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q5/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q5",
    "questionN": 5,
    "questionText": "What quorum should apply during the pilot?",
    "option": "b",
    "optionLabel": "A fixed minimum of 20 votes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:51:16",
      "quote": "we need 20 votes"
    },
    "status": "tie",
    "outcome": {
      "votes": 6,
      "ballots": 24,
      "abstain": 5,
      "result": "tie"
    },
    "notes": "Tied 6 to 6; the quorum question went back to the 23 Nov session (draft ballot question 1).",
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q5/c",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q5",
    "questionN": 5,
    "questionText": "What quorum should apply during the pilot?",
    "option": "c",
    "optionLabel": "10% of the voting body",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:51:16",
      "quote": "10% of the, the, the voting body"
    },
    "status": "not_approved",
    "outcome": {
      "votes": 2,
      "ballots": 24,
      "abstain": 5,
      "result": "tie"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q5/d",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q5",
    "questionN": 5,
    "questionText": "What quorum should apply during the pilot?",
    "option": "d",
    "optionLabel": "25% of the voting body",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:51:16",
      "quote": "or 25% of the voting body"
    },
    "status": "tie",
    "outcome": {
      "votes": 6,
      "ballots": 24,
      "abstain": 5,
      "result": "tie"
    },
    "notes": "Tied 6 to 6; the quorum question went back to the 23 Nov session (draft ballot question 1).",
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q6/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q6",
    "questionN": 6,
    "questionText": "Which co-editor arrangement should apply?",
    "option": "a",
    "optionLabel": "Up to 3 seats, 2 approvals needed (the current site setup)",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:49:36",
      "quote": "3 co-editors and 2 approvals needed… This is what chat suggested"
    },
    "seconders": [
      {
        "name": "Gael Van Weyenbergh",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "meta-governance-2026-11-16",
          "at": "00:51:07",
          "quote": "Let’s try it out like this."
        }
      }
    ],
    "notes": "The setup the host had already put on the site, from the ChatGPT straw proposal.",
    "status": "approved",
    "outcome": {
      "votes": 20,
      "ballots": 24,
      "abstain": 2,
      "result": "winner"
    }
  },
  {
    "id": "meta-governance-2026-11-16/q6/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q6",
    "questionN": 6,
    "questionText": "Which co-editor arrangement should apply?",
    "option": "b",
    "optionLabel": "2 seats, both approvals needed (the Version 1.0 text)",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:49:36",
      "quote": "are there people who would prefer to stay with two co-editors"
    },
    "notes": "The Version 1.0 text. Stella Alvo raised the concern that three co-editors would be hard to fill (00:41:37).",
    "status": "not_approved",
    "outcome": {
      "votes": 2,
      "ballots": 24,
      "abstain": 2,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q7/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q7",
    "questionN": 7,
    "questionText": "What should happen when one co-editor declines?",
    "option": "a",
    "optionLabel": "Keep the current rule: the decline carries a note, and two approvals can overrule it",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:18:52",
      "quote": "having the possibility that two yeses can overrule a no"
    },
    "notes": "The current rule. Lord M.E.G.A Zion said \"I’m gonna second them\" (01:18:10) after Leandra Preston spoke against a single decline ending a proposal; it is not clear whether that seconds keeping this rule or the further-review alternative, so no seconder is recorded.",
    "status": "approved",
    "outcome": {
      "votes": 16,
      "ballots": 24,
      "abstain": 1,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q7/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q7",
    "questionN": 7,
    "questionText": "What should happen when one co-editor declines?",
    "option": "b",
    "optionLabel": "One decline ends the proposal",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:16:52",
      "quote": "we could make it so that… just one decline ends the proposal"
    },
    "notes": "A question Claude had identified, put to the room by the host. Leandra Preston, Benn Konsynski and Lord M.E.G.A Zion spoke against it (01:17:26 to 01:18:24).",
    "status": "not_approved",
    "outcome": {
      "votes": 0,
      "ballots": 24,
      "abstain": 1,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q7/c",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q7",
    "questionN": 7,
    "questionText": "What should happen when one co-editor declines?",
    "option": "c",
    "optionLabel": "A decline sends the proposal to further review",
    "origin": "participant",
    "proposer": "Leandra Preston",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:17:26",
      "quote": "Or one could send it to a level to be looked at"
    },
    "status": "not_approved",
    "outcome": {
      "votes": 7,
      "ballots": 24,
      "abstain": 1,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q8/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q8",
    "questionN": 8,
    "questionText": "Who should approve a chapter title change?",
    "option": "a",
    "optionLabel": "The steering committee, or the council once one exists",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:57:35",
      "quote": "A title change to a chapter requires steering approval"
    },
    "notes": "From the ChatGPT straw proposal.",
    "status": "not_approved",
    "outcome": {
      "votes": 8,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q8/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q8",
    "questionN": 8,
    "questionText": "Who should approve a chapter title change?",
    "option": "b",
    "optionLabel": "75% of the chapter's authors and co-editors, then the steering committee or council",
    "origin": "participant",
    "proposer": "Stella Alvo",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:00:17",
      "quote": "at least 75% of the… Of the people who wrote the chapter"
    },
    "seconders": [
      {
        "name": "Leandra Preston",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "meta-governance-2026-11-16",
          "at": "01:00:24",
          "quote": "Oh, yeah. And authors. Yeah, yeah. Good point."
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 16,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    }
  },
  {
    "id": "meta-governance-2026-11-16/q8/c",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q8",
    "questionN": 8,
    "questionText": "Who should approve a chapter title change?",
    "option": "c",
    "optionLabel": "A full community vote",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:59:06",
      "quote": "it may be that it should actually go to the entire community as a vote"
    },
    "status": "not_approved",
    "outcome": {
      "votes": 0,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q9/yes",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q9",
    "questionN": 9,
    "questionText": "Should the community elect a council to screen ballots for readiness (not to decide them)?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:13:31",
      "quote": "that council should probably be elected"
    },
    "status": "approved",
    "outcome": {
      "votes": 17,
      "ballots": 24,
      "abstain": 4,
      "result": "passed"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q9/no",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q9",
    "questionN": 9,
    "questionText": "Should the community elect a council to screen ballots for readiness (not to decide them)?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 3,
      "ballots": 24,
      "abstain": 4,
      "result": "passed"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q10/yes",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q10",
    "questionN": 10,
    "questionText": "Should an interim council of Daveed Benjamin, Leandra Preston, Michelle Thuo, Phahsa and Renad Baomar serve until a council is elected, and prepare the elections?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "16 Nov draft: proposal added after the meeting",
      "file": "src/data/sessions/2026-11-16-draft.json",
      "quote": "Daveed Benjamin proposes appointing an interim council that acts now and prepares for council elections.",
      "href": "/events/meta-governance-2026-11-16#draft"
    },
    "notes": "Made after the meeting, so it is not in the transcript. The council was formed in the 23 Nov meeting once Michelle Thuo confirmed in the chat (23 Nov 00:51:35).",
    "status": "approved",
    "outcome": {
      "votes": 21,
      "ballots": 24,
      "abstain": 3,
      "result": "passed"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q10/no",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q10",
    "questionN": 10,
    "questionText": "Should an interim council of Daveed Benjamin, Leandra Preston, Michelle Thuo, Phahsa and Renad Baomar serve until a council is elected, and prepare the elections?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 0,
      "ballots": 24,
      "abstain": 3,
      "result": "passed"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q11/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q11",
    "questionN": 11,
    "questionText": "If a council is elected, how many members should it have?",
    "option": "a",
    "optionLabel": "5",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:13:31",
      "quote": "Should it be 5? Should it be 7?"
    },
    "seconders": [
      {
        "name": "Gael Van Weyenbergh",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "meta-governance-2026-11-16",
          "at": "01:14:56",
          "quote": "I think five is good."
        }
      }
    ],
    "notes": "The host also read out a participant named only as Suzanne saying to start with five (01:15:13); not recorded as a supporter.",
    "status": "not_approved",
    "outcome": {
      "votes": 7,
      "ballots": 24,
      "abstain": 2,
      "result": "winner"
    }
  },
  {
    "id": "meta-governance-2026-11-16/q11/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q11",
    "questionN": 11,
    "questionText": "If a council is elected, how many members should it have?",
    "option": "b",
    "optionLabel": "7",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:13:31",
      "quote": "Should it be 5? Should it be 7?"
    },
    "status": "approved",
    "outcome": {
      "votes": 11,
      "ballots": 24,
      "abstain": 2,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q11/c",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q11",
    "questionN": 11,
    "questionText": "If a council is elected, how many members should it have?",
    "option": "c",
    "optionLabel": "9",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:13:31",
      "quote": "like five, seven, nine"
    },
    "status": "not_approved",
    "outcome": {
      "votes": 4,
      "ballots": 24,
      "abstain": 2,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q12/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q12",
    "questionN": 12,
    "questionText": "If a council is elected, what should its scope be?",
    "option": "a",
    "optionLabel": "The Desirable Properties only",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:15:13",
      "quote": "I’m kind of leaning towards having a council that would be specifically on the desirable properties"
    },
    "seconders": [
      {
        "name": "Renad Baomar",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "meta-governance-2026-11-16",
          "at": "01:15:13",
          "quote": "Renad says yes."
        }
      }
    ],
    "notes": "Renad Baomar’s yes was in the chat; the host read it out.",
    "status": "not_approved",
    "outcome": {
      "votes": 9,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    }
  },
  {
    "id": "meta-governance-2026-11-16/q12/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q12",
    "questionN": 12,
    "questionText": "If a council is elected, what should its scope be?",
    "option": "b",
    "optionLabel": "The Desirable Properties and the wider Meta-Layer Initiative, including Metaweb Academy",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:15:13",
      "quote": "or it could be Metalayer Council… Desirable Properties and. the Metalayer Academy"
    },
    "status": "approved",
    "outcome": {
      "votes": 15,
      "ballots": 24,
      "abstain": 0,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q13/yes",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q13",
    "questionN": 13,
    "questionText": "Should council screening use published criteria, with written reasons for every item held back?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:48:38",
      "quote": "We should probably have a published screening criteria"
    },
    "status": "approved",
    "outcome": {
      "votes": 21,
      "ballots": 24,
      "abstain": 1,
      "result": "passed"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q13/no",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q13",
    "questionN": 13,
    "questionText": "Should council screening use published criteria, with written reasons for every item held back?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 2,
      "ballots": 24,
      "abstain": 1,
      "result": "passed"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q14/yes",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q14",
    "questionN": 14,
    "questionText": "Should new co-editors sign a co-editor agreement?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:22:45",
      "quote": "What do you all think about having some kind of co-editor agreement?"
    },
    "seconders": [
      {
        "name": "Renad Baomar",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "meta-governance-2026-11-16",
          "at": "01:22:45",
          "quote": "Renad says yes."
        }
      },
      {
        "name": "Joel Okomoli",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "meta-governance-2026-11-16",
          "at": "01:23:50",
          "quote": "Joel says yes as well."
        }
      }
    ],
    "notes": "Both yeses were in the chat and read out by the host; he also said Allison Gustavson was nodding (01:22:45).",
    "status": "approved",
    "outcome": {
      "votes": 17,
      "ballots": 23,
      "abstain": 2,
      "result": "passed"
    }
  },
  {
    "id": "meta-governance-2026-11-16/q14/no",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q14",
    "questionN": 14,
    "questionText": "Should new co-editors sign a co-editor agreement?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 4,
      "ballots": 23,
      "abstain": 2,
      "result": "passed"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q15/a",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q15",
    "questionN": 15,
    "questionText": "How should new co-editors be vetted?",
    "option": "a",
    "optionLabel": "No vetting beyond account age",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:19:28",
      "quote": "But it does not have any vetting, so how do people feel about that?"
    },
    "notes": "The current setup: any account at least 7 days old.",
    "status": "not_approved",
    "outcome": {
      "votes": 4,
      "ballots": 24,
      "abstain": 2,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q15/b",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q15",
    "questionN": 15,
    "questionText": "How should new co-editors be vetted?",
    "option": "b",
    "optionLabel": "A questionnaire that is published but not screened",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:20:57",
      "quote": "these, uh, prerequisites or questionnaires or even voluntary statements"
    },
    "notes": "The host split the questionnaire into screened and not screened (01:22:01); Lord M.E.G.A Zion answered \"Both\" (01:22:18).",
    "status": "not_approved",
    "outcome": {
      "votes": 4,
      "ballots": 24,
      "abstain": 2,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "meta-governance-2026-11-16/q15/c",
    "session": "meta-governance-2026-11-16",
    "sessionLabel": "16 Nov 2026: Meeting agreements: how we decide",
    "sessionHref": "/events/meta-governance-2026-11-16",
    "question": "q15",
    "questionN": 15,
    "questionText": "How should new co-editors be vetted?",
    "option": "c",
    "optionLabel": "A questionnaire screened against published criteria",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "01:20:57",
      "quote": "these, uh, prerequisites or questionnaires or even voluntary statements"
    },
    "notes": "The host split the questionnaire into screened and not screened (01:22:01); Lord M.E.G.A Zion answered \"Both\" (01:22:18).",
    "status": "approved",
    "outcome": {
      "votes": 14,
      "ballots": 24,
      "abstain": 2,
      "result": "winner"
    },
    "seconders": []
  },
  {
    "id": "listening-2026-11-23/q1/a",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q1",
    "questionN": 1,
    "questionText": "What quorum should apply to ballots during the four-session pilot?",
    "option": "a",
    "optionLabel": "No quorum",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-23",
      "at": "00:35:28",
      "quote": "Would people be willing to consent to no quorum for the next four weeks?"
    },
    "notes": "No one objected to the consent call (00:35:28), but the host kept the question open after Joel Okomoli spoke for 25% (00:37:04). Question 5 of the 16 Nov ballot tied on quorum.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 1,
      "ballots": 6,
      "abstain": 0,
      "result": "winner"
    }
  },
  {
    "id": "listening-2026-11-23/q1/b",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q1",
    "questionN": 1,
    "questionText": "What quorum should apply to ballots during the four-session pilot?",
    "option": "b",
    "optionLabel": "A minimum of 20 votes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:51:16",
      "quote": "we need 20 votes"
    },
    "notes": "Carried from the 16 Nov ballot, where it tied 6 to 6 with 25% of the voting body.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 1,
      "ballots": 6,
      "abstain": 0,
      "result": "winner"
    }
  },
  {
    "id": "listening-2026-11-23/q1/c",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q1",
    "questionN": 1,
    "questionText": "What quorum should apply to ballots during the four-session pilot?",
    "option": "c",
    "optionLabel": "25% of the voting body",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "meta-governance-2026-11-16",
      "at": "00:51:16",
      "quote": "or 25% of the voting body"
    },
    "seconders": [
      {
        "name": "Joel Okomoli",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-23",
          "at": "00:36:09",
          "quote": "I think 25% is fair."
        }
      }
    ],
    "notes": "Carried from the 16 Nov ballot, where it tied 6 to 6 with a minimum of 20 votes.",
    "status": "approved",
    "outcome": {
      "votes": 4,
      "ballots": 6,
      "abstain": 0,
      "result": "winner"
    }
  },
  {
    "id": "listening-2026-11-23/q1/d",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q1",
    "questionN": 1,
    "questionText": "What quorum should apply to ballots during the four-session pilot?",
    "option": "d",
    "optionLabel": "75% of the active voting body",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-23",
      "at": "00:37:04",
      "quote": "Maybe we could think about it as 25% of the active voting body"
    },
    "notes": "Defined by the host on 25 November: the people who have voted in a ballot or taken part in a session during the pilot (about 28 people as of 25 November). Changed by the host on 26 November, during council screening, from 25% to 75% of the active voting body (21 votes), since 25% would be only 7 votes.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 0,
      "ballots": 6,
      "abstain": 0,
      "result": "winner"
    }
  },
  {
    "id": "listening-2026-11-23/q2/yes",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should an option need a second from another participant before it goes into the draft ballot?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Markabadi",
    "proposerEvidence": {
      "kind": "source",
      "label": "20 Nov walk-through with Markabadi",
      "file": "src/data/meeting-pads/2026-11-20-session-page-review.ts",
      "at": "06:54",
      "quote": "It’s like being seconded. It needs to be seconded.",
      "href": "/pads/meetings/2026-11-20-session-page-review"
    },
    "presentedBy": {
      "name": "Daveed Benjamin",
      "evidence": {
        "kind": "transcript",
        "session": "listening-2026-11-23",
        "at": "00:53:29",
        "quote": "Markabadi suggested that an idea only goes onto the ballot if someone seconds it."
      }
    },
    "seconders": [
      {
        "name": "Laura Del Campo",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-23",
          "at": "00:55:20",
          "quote": "I don’t have a problem with that. I think that is good."
        }
      },
      {
        "name": "Leandra Preston",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-23",
          "at": "00:55:39",
          "quote": "I think seconding before sending it to the draft seems like a good strategy."
        }
      },
      {
        "name": "Joel Okomoli",
        "kind": "support",
        "evidence": {
          "kind": "source",
          "label": "Zoom chat, 23 Nov (Deepi’s log)",
          "file": "~/layered-web-videos/dp-session-2026-11-23/deepi/transcript.jsonl",
          "at": "36:14",
          "quote": "+1"
        }
      }
    ],
    "notes": "Joel Okomoli’s +1 is in the Zoom chat (Deepi’s clock 36:14, about 00:55:35 on the recording), not in the spoken transcript.",
    "status": "approved",
    "outcome": {
      "votes": 5,
      "ballots": 5,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q2/no",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should an option need a second from another participant before it goes into the draft ballot?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 0,
      "ballots": 5,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q3/yes",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q3",
    "questionN": 3,
    "questionText": "Should draft ballot options be written in plain English first, before formal wording?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Markabadi",
    "proposerEvidence": {
      "kind": "source",
      "label": "20 Nov walk-through with Markabadi",
      "file": "src/data/meeting-pads/2026-11-20-session-page-review.ts",
      "at": "09:38",
      "quote": "So having those constrictions in your call, I think would be great.",
      "href": "/pads/meetings/2026-11-20-session-page-review"
    },
    "presentedBy": {
      "name": "Daveed Benjamin",
      "evidence": {
        "kind": "transcript",
        "session": "listening-2026-11-23",
        "at": "00:55:58",
        "quote": "plain English before formal wording"
      }
    },
    "status": "approved",
    "seconders": [],
    "outcome": {
      "votes": 6,
      "ballots": 6,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q3/no",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q3",
    "questionN": 3,
    "questionText": "Should draft ballot options be written in plain English first, before formal wording?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 0,
      "ballots": 6,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q4/yes",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q4",
    "questionN": 4,
    "questionText": "Should each session open with an optional 30-second check-in?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Markabadi",
    "proposerEvidence": {
      "kind": "source",
      "label": "20 Nov walk-through with Markabadi",
      "file": "src/data/meeting-pads/2026-11-20-session-page-review.ts",
      "at": "09:38",
      "quote": "So having those constrictions in your call, I think would be great.",
      "href": "/pads/meetings/2026-11-20-session-page-review"
    },
    "presentedBy": {
      "name": "Daveed Benjamin",
      "evidence": {
        "kind": "transcript",
        "session": "listening-2026-11-23",
        "at": "00:55:58",
        "quote": "He’d like to see a check-in"
      }
    },
    "status": "approved",
    "seconders": [],
    "outcome": {
      "votes": 5,
      "ballots": 6,
      "abstain": 1,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q4/no",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q4",
    "questionN": 4,
    "questionText": "Should each session open with an optional 30-second check-in?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 0,
      "ballots": 6,
      "abstain": 1,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q5/yes",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q5",
    "questionN": 5,
    "questionText": "Should each session focus on one major inquiry?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Markabadi",
    "proposerEvidence": {
      "kind": "source",
      "label": "20 Nov walk-through with Markabadi",
      "file": "src/data/meeting-pads/2026-11-20-session-page-review.ts",
      "at": "09:38",
      "quote": "So having those constrictions in your call, I think would be great.",
      "href": "/pads/meetings/2026-11-20-session-page-review"
    },
    "presentedBy": {
      "name": "Daveed Benjamin",
      "evidence": {
        "kind": "transcript",
        "session": "listening-2026-11-23",
        "at": "00:55:58",
        "quote": "He also suggested one major inquiry per session"
      }
    },
    "notes": "The host said this needs clarification from Markabadi (00:55:58).",
    "status": "approved",
    "seconders": [],
    "outcome": {
      "votes": 6,
      "ballots": 6,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q5/no",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q5",
    "questionN": 5,
    "questionText": "Should each session focus on one major inquiry?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 0,
      "ballots": 6,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q6/yes",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q6",
    "questionN": 6,
    "questionText": "Should Deepi, the meeting assistant, raise its hand when it notices something to add?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Markabadi",
    "proposerEvidence": {
      "kind": "source",
      "label": "20 Nov walk-through with Markabadi",
      "file": "src/data/meeting-pads/2026-11-20-session-page-review.ts",
      "at": "10:45",
      "quote": "We could have the AI raise its hand.",
      "href": "/pads/meetings/2026-11-20-session-page-review"
    },
    "presentedBy": {
      "name": "Daveed Benjamin",
      "evidence": {
        "kind": "transcript",
        "session": "listening-2026-11-23",
        "at": "00:55:58",
        "quote": "it would be great if the AI could raise its hand"
      }
    },
    "status": "approved",
    "seconders": [],
    "outcome": {
      "votes": 6,
      "ballots": 6,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q6/no",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q6",
    "questionN": 6,
    "questionText": "Should Deepi, the meeting assistant, raise its hand when it notices something to add?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 0,
      "ballots": 6,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q7/yes",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q7",
    "questionN": 7,
    "questionText": "Should the Desirable Properties offer opt-in text reminders?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Markabadi",
    "proposerEvidence": {
      "kind": "source",
      "label": "20 Nov walk-through with Markabadi",
      "file": "src/data/meeting-pads/2026-11-20-session-page-review.ts",
      "at": "31:52",
      "quote": "Just a simple text reminder",
      "href": "/pads/meetings/2026-11-20-session-page-review"
    },
    "presentedBy": {
      "name": "Daveed Benjamin",
      "evidence": {
        "kind": "transcript",
        "session": "listening-2026-11-23",
        "at": "00:58:17",
        "quote": "Text reminders: opt-in texts that skip people who have already voted."
      }
    },
    "status": "approved",
    "seconders": [],
    "outcome": {
      "votes": 6,
      "ballots": 6,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q7/no",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q7",
    "questionN": 7,
    "questionText": "Should the Desirable Properties offer opt-in text reminders?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 0,
      "ballots": 6,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q8/yes",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q8",
    "questionN": 8,
    "questionText": "Should session transcripts be published on the session page and kept?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-23",
      "at": "00:47:17",
      "quote": "Do people have any issues with the transcripts being put on the session page and retained?"
    },
    "seconders": [
      {
        "name": "Laura Del Campo",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-23",
          "at": "00:49:15",
          "quote": "being able to see the transcript, would be great. I agree with it."
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 5,
      "ballots": 6,
      "abstain": 1,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q8/no",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q8",
    "questionN": 8,
    "questionText": "Should session transcripts be published on the session page and kept?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 0,
      "ballots": 6,
      "abstain": 1,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-23/q9/a",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q9",
    "questionN": 9,
    "questionText": "After the front matter, how should the book club choose what to read?",
    "option": "a",
    "optionLabel": "In book order, from DP1 onward",
    "origin": "drafted",
    "proposer": null,
    "proposerEvidence": null,
    "notes": "Not recorded: nobody proposed reading in book order after the front matter. The draft wrote it as the alternative to Joel Okomoli’s option.",
    "status": "not_approved",
    "seconders": [],
    "outcome": {
      "votes": 2,
      "ballots": 6,
      "abstain": 0,
      "result": "winner"
    }
  },
  {
    "id": "listening-2026-11-23/q9/b",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "q9",
    "questionN": 9,
    "questionText": "After the front matter, how should the book club choose what to read?",
    "option": "b",
    "optionLabel": "Chapters the group picks by interest or background",
    "origin": "participant",
    "proposer": "Joel Okomoli",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-23",
      "at": "01:14:01",
      "quote": "we have to look at chapters that are of interest to us"
    },
    "notes": "Joel Okomoli’s \"I second that\" (01:14:45) seconds putting the cadence on next week’s agenda, not this option.",
    "status": "approved",
    "seconders": [],
    "outcome": {
      "votes": 4,
      "ballots": 6,
      "abstain": 0,
      "result": "winner"
    }
  },
  {
    "id": "listening-2026-11-23/decided/book-club-front-matter",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "decided",
    "questionN": null,
    "questionText": "Decided in the meeting",
    "option": "book-club-front-matter",
    "optionLabel": "A 30-minute book club in the 30 Nov session, on the front matter",
    "origin": "participant",
    "proposer": "Salwa El Mais",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-23",
      "at": "01:12:48",
      "quote": "let’s go ahead, and the next session will start the book club with the first part"
    },
    "contributors": [
      {
        "name": "Daveed Benjamin",
        "what": "floated the plan",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-23",
          "at": "01:11:39",
          "quote": "Should we just go ahead and say that next week we’ll have a book club section of 30 minutes?"
        }
      }
    ],
    "seconders": [
      {
        "name": "Leandra Preston",
        "kind": "second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-23",
          "at": "01:13:25",
          "quote": "I’ll second."
        }
      }
    ],
    "status": "decided_in_meeting",
    "outcome": null
  },
  {
    "id": "listening-2026-11-23/decided/book-club-cadence-agenda",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "decided",
    "questionN": null,
    "questionText": "Decided in the meeting",
    "option": "book-club-cadence-agenda",
    "optionLabel": "Put the book club cadence on the 30 Nov agenda",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-23",
      "at": "01:14:38",
      "quote": "So maybe that’s the decision we’d want to put in for next week: the cadence of the book club."
    },
    "contributors": [
      {
        "name": "Joel Okomoli",
        "what": "raised the cadence question",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-23",
          "at": "01:14:01",
          "quote": "After that, I think we have to look at chapters that are of interest to us"
        }
      }
    ],
    "seconders": [
      {
        "name": "Joel Okomoli",
        "kind": "second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-23",
          "at": "01:14:45",
          "quote": "Yes. I second that."
        }
      }
    ],
    "status": "decided_in_meeting",
    "notes": "Deepi’s seconded list names Daveed Benjamin as the seconder; the transcript has Joel Okomoli seconding (01:14:45), which this record follows.",
    "outcome": null
  },
  {
    "id": "listening-2026-11-23/raised/daily-review-sprints",
    "session": "listening-2026-11-23",
    "sessionLabel": "23 Nov 2026: Ballot results and the first weekly cycle",
    "sessionHref": "/events/listening-2026-11-23",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "daily-review-sprints",
    "optionLabel": "Daily sprints as the review cadence",
    "origin": "participant",
    "proposer": "Mike McGuire",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-23",
      "at": "00:49:30",
      "quote": "Mike McGuire suggested daily sprints as a review cadence"
    },
    "status": "proposed",
    "notes": "Raised by email and read out by the host. Held for Mike McGuire to explain it during this cycle.",
    "seconders": [],
    "outcome": null
  },
  {
    "id": "listening-2026-11-30/agenda/v11-december-nautilus",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "agenda",
    "questionN": null,
    "questionText": "Proposals on the agenda",
    "option": "v11-december-nautilus",
    "optionLabel": "Freeze Version 1.1 on 14 December, publish it by the end of December, put it on sale, and enter it for the Nautilus Book Awards",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "30 Nov agenda",
      "file": "src/lib/dp-roundups.ts",
      "quote": "Freeze Version 1.1 on 14 December, publish it by the end of December",
      "href": "/roundups/2026-11-30"
    },
    "status": "on_agenda",
    "seconders": [],
    "outcome": null,
    "notes": "Discussed on 30 November (00:43:20 to 00:48:54); on the draft ballot as question 1."
  },
  {
    "id": "listening-2026-11-30/agenda/book-revenue",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "agenda",
    "questionN": null,
    "questionText": "Proposals on the agenda",
    "option": "book-revenue",
    "optionLabel": "Where should any revenue from the book go?",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "30 Nov agenda",
      "file": "src/lib/dp-roundups.ts",
      "quote": "Where should any revenue from the book go?",
      "href": "/roundups/2026-11-30"
    },
    "status": "on_agenda",
    "seconders": [],
    "outcome": null,
    "notes": "Options gathered in the session (00:49:10 to 00:55:30); on the draft ballot as questions 2 to 4."
  },
  {
    "id": "listening-2026-11-30/agenda/rights-chapter",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "agenda",
    "questionN": null,
    "questionText": "Proposals on the agenda",
    "option": "rights-chapter",
    "optionLabel": "Add a Rights chapter to the book",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "30 Nov agenda",
      "file": "src/lib/dp-roundups.ts",
      "quote": "Add a Rights chapter to the book",
      "href": "/roundups/2026-11-30"
    },
    "status": "on_agenda",
    "seconders": [],
    "outcome": null,
    "notes": "Discussed in the book club on 30 November (01:06:49); on the draft ballot as question 8."
  },
  {
    "id": "listening-2026-11-30/q1/yes",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should Version 1.1 be frozen on 14 December, published by 31 December 2026 and entered for the 2027 Nautilus Book Awards?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "00:43:20",
      "quote": "First: Version 1.1, freeze on December 14th"
    },
    "seconders": [
      {
        "name": "Phahsa",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-30",
          "at": "00:48:54",
          "quote": "the nonprofit we work with"
        }
      }
    ],
    "notes": "Also on the agenda (src/lib/dp-roundups.ts). The only support on the record is Phahsa’s offer of help with fees (00:48:54; in the Zoom chat: “Our non-Profit would like to support the effort as well.”). No one said they seconded it.",
    "status": "approved",
    "outcome": {
      "votes": 23,
      "ballots": 25,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q1/no",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should Version 1.1 be frozen on 14 December, published by 31 December 2026 and entered for the 2027 Nautilus Book Awards?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 2,
      "ballots": 25,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q2/yes",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should revenue from the book go to the Meta-Layer Initiative, managed by the council, to pay or reimburse costs such as ISBNs and award entries?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "00:49:10",
      "quote": "Here's an option: the book revenues could go to the Meta-Layer Initiative"
    },
    "seconders": [],
    "notes": "Seconded (“Yeah, of course”, 00:51:32) by a participant the recording does not identify, so no seconder is named. Deepi was not in the meeting.",
    "status": "approved",
    "outcome": {
      "votes": 24,
      "ballots": 25,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q2/no",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should revenue from the book go to the Meta-Layer Initiative, managed by the council, to pay or reimburse costs such as ISBNs and award entries?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 1,
      "ballots": 25,
      "abstain": 0,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q3/yes",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q3",
    "questionN": 3,
    "questionText": "Should part of any revenue from the book fund outreach, including incentives for people who bring others in?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "00:49:46",
      "quote": "I believe it should be invested in outreach"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-30",
          "at": "00:51:18",
          "quote": "Yeah, well, I second yours."
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 17,
      "ballots": 25,
      "abstain": 5,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q3/no",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q3",
    "questionN": 3,
    "questionText": "Should part of any revenue from the book fund outreach, including incentives for people who bring others in?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 3,
      "ballots": 25,
      "abstain": 5,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q4/yes",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q4",
    "questionN": 4,
    "questionText": "Should a small part of any revenue go to thanking people who give a lot of time, as a token rather than a salary?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "00:53:53",
      "quote": "Yes, I'd like to back that"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-30",
          "at": "00:55:30",
          "quote": "Yeah, I really like that."
        }
      }
    ],
    "notes": "Proposed by Lord M.E.G.A Zion (00:53:53, named in Zoom’s transcript), in the same turn that backed the ambassadors idea.",
    "status": "approved",
    "outcome": {
      "votes": 19,
      "ballots": 25,
      "abstain": 3,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q4/no",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q4",
    "questionN": 4,
    "questionText": "Should a small part of any revenue go to thanking people who give a lot of time, as a token rather than a salary?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 3,
      "ballots": 25,
      "abstain": 3,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q5/yes",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q5",
    "questionN": 5,
    "questionText": "Should the book have ambassadors who host side events in their communities and share educational content around its launch?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Renad Baomar",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "00:52:01",
      "quote": "we can do something like side events"
    },
    "contributors": [
      {
        "name": "Daveed Benjamin",
        "what": "added tracked and rewarded referrals",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-30",
          "at": "00:52:36",
          "quote": "I want to make explicit"
        }
      }
    ],
    "seconders": [
      {
        "name": "Lord M.E.G.A Zion",
        "kind": "second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-30",
          "at": "00:53:53",
          "quote": "Yes, I'd like to back that"
        }
      },
      {
        "name": "Micah Nyatindo",
        "kind": "support",
        "evidence": {
          "kind": "source",
          "label": "Zoom chat, 30 Nov",
          "file": "~/handoff/sessions/2026-11-30/zoom/chat.txt",
          "at": "10:58:29",
          "quote": "I can also help in what Renad is saying"
        }
      }
    ],
    "notes": "Renad Baomar added ambassadors and asked for a second (00:53:27). It was backed (“Yes, I’d like to back that”, 00:53:53) by Lord M.E.G.A Zion (named in Zoom’s transcript). The Zoom chat names Renad Baomar as the source of the idea (Micah Nyatindo, 10:58 PT, about 00:54:01 on the recording).",
    "status": "approved",
    "outcome": {
      "votes": 23,
      "ballots": 25,
      "abstain": 2,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q5/no",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q5",
    "questionN": 5,
    "questionText": "Should the book have ambassadors who host side events in their communities and share educational content around its launch?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 0,
      "ballots": 25,
      "abstain": 2,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q6/yes",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q6",
    "questionN": 6,
    "questionText": "Should we explore a membership community of practice around the book, with a small monthly contribution and small-group discussion of a chapter a week?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "00:56:20",
      "quote": "instead of thinking about selling the book, think more of a membership"
    },
    "seconders": [
      {
        "name": "Allison Gustavson",
        "kind": "support",
        "evidence": {
          "kind": "source",
          "label": "Zoom chat, 30 Nov",
          "file": "~/handoff/sessions/2026-11-30/zoom/chat.txt",
          "at": "11:02:35",
          "quote": "I agree wholeheartedly"
        }
      }
    ],
    "notes": "Allison Gustavson’s chat message (11:02 PT, about 00:58:07 on the recording) came as Rick Botelho finished; the timing suggests it was about this idea, but the message does not say so. The host said it goes to next week as a new proposal (00:58:14).",
    "status": "open_for_review",
    "outcome": {
      "votes": 10,
      "ballots": 25,
      "abstain": 7,
      "result": "open_for_review"
    }
  },
  {
    "id": "listening-2026-11-30/q6/no",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q6",
    "questionN": 6,
    "questionText": "Should we explore a membership community of practice around the book, with a small monthly contribution and small-group discussion of a chapter a week?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "open_for_review",
    "outcome": {
      "votes": 8,
      "ballots": 25,
      "abstain": 7,
      "result": "open_for_review"
    }
  },
  {
    "id": "listening-2026-11-30/q7/yes",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q7",
    "questionN": 7,
    "questionText": "Should we explore turning the book club into an ongoing global learning community online, starting with a pilot?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Renad Baomar",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "01:11:28",
      "quote": "take our book club beyond casual reading sessions"
    },
    "seconders": [
      {
        "name": "Allison Gustavson",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-30",
          "at": "01:15:07",
          "quote": "I definitely am interested as well."
        }
      },
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-30",
          "at": "01:15:11",
          "quote": "we'll put that on the ballot as something to explore"
        }
      }
    ],
    "notes": "Michelle Thuo reacted with a plus to Allison Gustavson’s chat message of support (“Renad I would love to help you”). Renad Baomar writes a first step for review by Allison Gustavson and Daveed Benjamin.",
    "status": "approved",
    "outcome": {
      "votes": 23,
      "ballots": 25,
      "abstain": 1,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q7/no",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q7",
    "questionN": 7,
    "questionText": "Should we explore turning the book club into an ongoing global learning community online, starting with a pilot?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 1,
      "ballots": 25,
      "abstain": 1,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q8/yes",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q8",
    "questionN": 8,
    "questionText": "Should Version 1.1 add a Rights chapter, after the Introduction and before DP1, that maps rights to the desirable properties?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "01:06:49",
      "quote": "maybe we should have a chapter on rights"
    },
    "seconders": [],
    "notes": "Also on the agenda (src/lib/dp-roundups.ts). One participant the recording does not identify answered “I think so” (01:10:27) when asked whether the mapping would help; no one said they seconded it.",
    "status": "approved",
    "outcome": {
      "votes": 21,
      "ballots": 23,
      "abstain": 2,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q8/no",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q8",
    "questionN": 8,
    "questionText": "Should Version 1.1 add a Rights chapter, after the Introduction and before DP1, that maps rights to the desirable properties?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 0,
      "ballots": 23,
      "abstain": 2,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q9/yes",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q9",
    "questionN": 9,
    "questionText": "Should the book add a chapter of cross-DP use cases and pilot demonstrations, as examples of what becomes possible?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "00:59:09",
      "quote": "maybe we should throw that in as something else we vote on"
    },
    "seconders": [
      {
        "name": "Laura Del Campo",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-11-30",
          "at": "00:58:41",
          "quote": "this is aligned with the insert I did for DP12"
        }
      }
    ],
    "notes": "Laura Del Campo, who mentioned her DP12 insertion on community governance (00:58:41, named in Zoom’s transcript), answered “Yes” (00:59:51). No one said they seconded it.",
    "status": "approved",
    "outcome": {
      "votes": 24,
      "ballots": 25,
      "abstain": 1,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/q9/no",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "q9",
    "questionN": 9,
    "questionText": "Should the book add a chapter of cross-DP use cases and pilot demonstrations, as examples of what becomes possible?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it.",
    "status": "not_approved",
    "outcome": {
      "votes": 0,
      "ballots": 25,
      "abstain": 1,
      "result": "passed"
    }
  },
  {
    "id": "listening-2026-11-30/decided/book-club-rights-chapter",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "decided",
    "questionN": null,
    "questionText": "Decided in the meeting",
    "option": "book-club-rights-chapter",
    "optionLabel": "Next week’s book club reads the draft Rights chapter",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "01:10:28",
      "quote": "Maybe that's what we read next week"
    },
    "seconders": [],
    "notes": "Confirmed by the host at the close (01:26:41). One participant the recording does not identify answered “I think so” (01:10:27); no one objected and no second is recorded. The 7 December book club was crowded out by the discussion; the reading moved to 14 December, with the Metaweb Charter (7 December record, 01:35:10).",
    "status": "decided_in_meeting",
    "outcome": null
  },
  {
    "id": "listening-2026-11-30/raised/agreed-ai-playground",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "agreed-ai-playground",
    "optionLabel": "One agreed AI playground and capability engine for the community",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "00:34:20",
      "quote": "Imagine if we had one agreed AI playground"
    },
    "seconders": [],
    "notes": "Raised in the reflections on the opening statement; not put forward as a ballot option.",
    "status": "proposed",
    "outcome": null
  },
  {
    "id": "listening-2026-11-30/raised/human-success-metrics",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "human-success-metrics",
    "optionLabel": "New, human-driven measures of success",
    "origin": "participant",
    "proposer": "Phahsa",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "00:25:05",
      "quote": "I would like to think about new metrics"
    },
    "seconders": [],
    "notes": "Raised in the reflections on the opening statement; the host added that success must be collective (00:27:19). Not put forward as a ballot option.",
    "status": "proposed",
    "outcome": null
  },
  {
    "id": "listening-2026-11-30/raised/early-warning-pilot",
    "session": "listening-2026-11-30",
    "sessionLabel": "30 Nov 2026: Superintelligence, Version 1.1 and the book club",
    "sessionHref": "/events/listening-2026-11-30",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "early-warning-pilot",
    "optionLabel": "A small early warning pilot: one live public source per country, clearly labelled as testing",
    "origin": "participant",
    "proposer": "Micah Nyatindo",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-11-30",
      "at": "01:24:19",
      "quote": "We started from a concept"
    },
    "seconders": [],
    "notes": "Asked of the group at the end of the early warning presentation; not a question for the book’s ballot. The host will share the early warning pad (01:26:41).",
    "status": "proposed",
    "outcome": null
  },
  {
    "id": "listening-2026-12-07/agenda/what-are-we",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "agenda",
    "questionN": null,
    "questionText": "Proposals on the agenda",
    "option": "what-are-we",
    "optionLabel": "What are we? A learning community, a steward community, a guild",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "7 Dec agenda",
      "file": "src/lib/dp-roundups.ts",
      "quote": "What are we? A learning community, a steward community, a guild",
      "href": "/roundups/2026-12-07"
    },
    "seconders": [],
    "status": "on_agenda",
    "outcome": null,
    "notes": "Presented on 7 December (01:09:17); on the draft ballot as question 1, multi-select."
  },
  {
    "id": "listening-2026-12-07/agenda/members-in-principle",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "agenda",
    "questionN": null,
    "questionText": "Proposals on the agenda",
    "option": "members-in-principle",
    "optionLabel": "Members and members in principle",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "7 Dec agenda",
      "file": "src/lib/dp-roundups.ts",
      "quote": "Members and members in principle",
      "href": "/roundups/2026-12-07"
    },
    "seconders": [],
    "status": "on_agenda",
    "outcome": null,
    "notes": "Presented on 7 December (01:10:23); on the draft ballot as question 2."
  },
  {
    "id": "listening-2026-12-07/agenda/our-name",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "agenda",
    "questionN": null,
    "questionText": "Proposals on the agenda",
    "option": "our-name",
    "optionLabel": "Our name for now",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "7 Dec agenda",
      "file": "src/lib/dp-roundups.ts",
      "quote": "Our name for now",
      "href": "/roundups/2026-12-07"
    },
    "seconders": [],
    "status": "on_agenda",
    "outcome": null,
    "notes": "Not reached in the 7 December meeting; on the draft ballot as question 3."
  },
  {
    "id": "listening-2026-12-07/q1/a",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q1",
    "questionN": 1,
    "questionText": "What are we? Tick every description that fits.",
    "option": "a",
    "optionLabel": "A learning community",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "01:09:17",
      "quote": "Are we a learning community?"
    },
    "seconders": [],
    "status": "approved",
    "outcome": {
      "votes": 18,
      "ballots": 26,
      "abstain": 1,
      "result": "passed"
    },
    "notes": "Phahsa said it makes sense to be all of these until best practices are established through community pilots (01:25:22); that view is not counted as support for one option."
  },
  {
    "id": "listening-2026-12-07/q1/b",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q1",
    "questionN": 1,
    "questionText": "What are we? Tick every description that fits.",
    "option": "b",
    "optionLabel": "A steward community",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "01:09:17",
      "quote": "Are we a learning community?"
    },
    "seconders": [
      {
        "name": "Lord M.E.G.A Zion",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-07",
          "at": "01:11:36",
          "quote": "takes the noble duty of stewardism"
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 19,
      "ballots": 26,
      "abstain": 1,
      "result": "passed"
    },
    "notes": "Phahsa said it makes sense to be all of these until best practices are established (01:25:22); not counted as support for one option."
  },
  {
    "id": "listening-2026-12-07/q1/c",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q1",
    "questionN": 1,
    "questionText": "What are we? Tick every description that fits.",
    "option": "c",
    "optionLabel": "A guild",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "01:09:17",
      "quote": "Are we a learning community?"
    },
    "seconders": [
      {
        "name": "Gustavo Avina Cerecer",
        "kind": "support",
        "evidence": {
          "kind": "source",
          "label": "Zoom chat, 7 Dec",
          "file": "~/handoff/sessions/2026-12-07/zoom/chat.txt",
          "at": "11:13:57",
          "quote": "Times demands at least a Guild"
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 15,
      "ballots": 26,
      "abstain": 1,
      "result": "passed"
    },
    "notes": "Gustavo Avina Cerecer’s chat line asks for a guild alongside a more open group that is always open to new members. Phahsa said it makes sense to be all of these for now (01:25:22); not counted as support for one option."
  },
  {
    "id": "listening-2026-12-07/q2/yes",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should we have two kinds of membership: members in principle (anyone who shares our aims and takes part) and members (who have gone through a process)?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "01:10:23",
      "quote": "Two kinds of members"
    },
    "seconders": [
      {
        "name": "Lord M.E.G.A Zion",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-07",
          "at": "01:11:36",
          "quote": "everyone coming here has to go through a vetting process"
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 23,
      "ballots": 26,
      "abstain": 2,
      "result": "passed"
    },
    "notes": "Lord M.E.G.A Zion spoke for a vetting process, from viewer and learner up to steward (01:11:36). Rick Botelho asked that the no votes be understood (01:30:11); not counted as support."
  },
  {
    "id": "listening-2026-12-07/q2/no",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should we have two kinds of membership: members in principle (anyone who shares our aims and takes part) and members (who have gone through a process)?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "not_approved",
    "outcome": {
      "votes": 1,
      "ballots": 26,
      "abstain": 2,
      "result": "passed"
    },
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it."
  },
  {
    "id": "listening-2026-12-07/q3/a",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q3",
    "questionN": 3,
    "questionText": "Which organizing name should we use for now?",
    "option": "a",
    "optionLabel": "Meta-Layer Guild",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "7 Dec agenda",
      "file": "src/lib/dp-roundups.ts",
      "quote": "Choose an organizing name from Meta-Layer Guild",
      "href": "/roundups/2026-12-07"
    },
    "seconders": [],
    "status": "screened_out",
    "outcome": null,
    "notes": "On the agenda; not discussed in the meeting. Held back at council screening (objection by Daveed Benjamin, 11 Dec: not discussed in the meeting; read the charter and decide what we are first); not voted on."
  },
  {
    "id": "listening-2026-12-07/q3/b",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q3",
    "questionN": 3,
    "questionText": "Which organizing name should we use for now?",
    "option": "b",
    "optionLabel": "Meta-Layer Stewards",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "7 Dec agenda",
      "file": "src/lib/dp-roundups.ts",
      "quote": "Choose an organizing name from Meta-Layer Guild",
      "href": "/roundups/2026-12-07"
    },
    "seconders": [],
    "status": "screened_out",
    "outcome": null,
    "notes": "On the agenda; not discussed in the meeting. Held back at council screening (objection by Daveed Benjamin, 11 Dec: not discussed in the meeting; read the charter and decide what we are first); not voted on."
  },
  {
    "id": "listening-2026-12-07/q3/c",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q3",
    "questionN": 3,
    "questionText": "Which organizing name should we use for now?",
    "option": "c",
    "optionLabel": "Desirable Properties Community",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "source",
      "label": "7 Dec agenda",
      "file": "src/lib/dp-roundups.ts",
      "quote": "Choose an organizing name from Meta-Layer Guild",
      "href": "/roundups/2026-12-07"
    },
    "seconders": [],
    "status": "screened_out",
    "outcome": null,
    "notes": "On the agenda; not discussed in the meeting. Held back at council screening (objection by Daveed Benjamin, 11 Dec: not discussed in the meeting; read the charter and decide what we are first); not voted on."
  },
  {
    "id": "listening-2026-12-07/q4/yes",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q4",
    "questionN": 4,
    "questionText": "Should we explore, after Version 1.1, designing our process so that other groups can replicate it, for example small groups that start their own communities and keep learning from each other?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Stefan Berres",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "01:16:21",
      "quote": "we should design a process that other communities can replicate"
    },
    "seconders": [
      {
        "name": "Phahsa",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-07",
          "at": "01:25:22",
          "quote": "I do like the idea of there being different groups that are splintering off"
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 19,
      "ballots": 26,
      "abstain": 2,
      "result": "passed"
    },
    "notes": "The host said it is not for before Version 1.1 and the conversation should continue (01:20:37). No one said they seconded it."
  },
  {
    "id": "listening-2026-12-07/q4/no",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "q4",
    "questionN": 4,
    "questionText": "Should we explore, after Version 1.1, designing our process so that other groups can replicate it, for example small groups that start their own communities and keep learning from each other?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "not_approved",
    "outcome": {
      "votes": 5,
      "ballots": 26,
      "abstain": 2,
      "result": "passed"
    },
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it."
  },
  {
    "id": "listening-2026-12-07/decided/book-club-rights-charter",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "decided",
    "questionN": null,
    "questionText": "Decided in the meeting",
    "option": "book-club-rights-charter",
    "optionLabel": "Next week’s book club reads the draft Rights chapter and the Metaweb Charter",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "01:35:10",
      "quote": "let's talk about the rights chapter"
    },
    "seconders": [],
    "status": "decided_in_meeting",
    "outcome": null,
    "notes": "This week’s book club was crowded out; no one objected and no second is recorded."
  },
  {
    "id": "listening-2026-12-07/raised/early-warning-case-study",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "early-warning-case-study",
    "optionLabel": "Early Warning as a case study for the book",
    "origin": "participant",
    "proposer": "Micah Nyatindo",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "00:20:49",
      "quote": "I'd like to propose early warning"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Proposed in the introductions; not discussed further and not seconded. The 30 November ballot passed a chapter of cross-DP use cases (question 9), where it could fit."
  },
  {
    "id": "listening-2026-12-07/raised/projects-space",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "projects-space",
    "optionLabel": "A place for participants to say what they are working on",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "00:35:13",
      "quote": "side projects or personal projects"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-07",
          "at": "00:41:22",
          "quote": "I think we need to create a space for people to say what they're working on"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "The host agreed and took it on as a follow-up; not a ballot question."
  },
  {
    "id": "listening-2026-12-07/raised/meta-learning-skills",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "meta-learning-skills",
    "optionLabel": "Meta-learning skills for working with AI, perhaps as a chapter",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "00:49:59",
      "quote": "how do we equip people with the meta-learning skills"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Asked as a question (“whether this is a chapter”); not put forward as a ballot option."
  },
  {
    "id": "listening-2026-12-07/raised/simple-headlines",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "simple-headlines",
    "optionLabel": "Simple headlines and communications around the book",
    "origin": "participant",
    "proposer": "John Paschoud",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "01:21:02",
      "quote": "you need simple headlines"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "A suggestion for reaching more people; not put forward as a ballot option."
  },
  {
    "id": "listening-2026-12-07/raised/animated-visuals",
    "session": "listening-2026-12-07",
    "sessionLabel": "7 Dec 2026: Superintelligently Wrong, part two",
    "sessionHref": "/events/listening-2026-12-07",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "animated-visuals",
    "optionLabel": "Animated visuals that carry the DPs across languages",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-07",
      "at": "01:11:36",
      "quote": "a lot of animated"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Recalls an offer of animations from an earlier session; not put forward as a ballot option."
  },
  {
    "id": "listening-2026-12-14/q1/yes",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should we set up an orientation for people new to the group: what the project is, what we are working on and why, what is asked of people and what a commitment means?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "LaRahna Hughes",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-14",
      "at": "01:06:00",
      "quote": "if there was some space for some sort of orientation"
    },
    "contributors": [
      {
        "name": "Renad Baomar",
        "what": "One session a month for orienting new members",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-14",
          "at": "01:11:21",
          "quote": "dedicating one of the sessions each month"
        }
      }
    ],
    "seconders": [
      {
        "name": "Lord M.E.G.A Zion",
        "kind": "second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-14",
          "at": "01:06:54",
          "quote": "Absolutely, I believe that's what I was"
        }
      },
      {
        "name": "Renad Baomar",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-14",
          "at": "01:11:21",
          "quote": "dedicating one of the sessions each month"
        }
      },
      {
        "name": "Allison Gustavson",
        "kind": "support",
        "evidence": {
          "kind": "source",
          "label": "Zoom chat, 14 Dec",
          "file": "~/handoff/sessions/2026-12-14/zoom/meeting_saved_new_chat.txt",
          "at": "11:03:15",
          "quote": "Exactly - we need onboarding and orientation"
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 24,
      "ballots": 25,
      "abstain": 0,
      "result": "passed"
    },
    "notes": "The host asked “Anyone second that?” (01:06:51) and Lord M.E.G.A Zion answered “Absolutely”, tying it to the welcome team in Lord M.E.G.A Zion’s drafts (00:02:37); counted as a second. Renad Baomar suggested one session a month for orienting new members. In the Zoom chat Joel Okomoli wrote that orientation sometimes kills innovation; not counted as support."
  },
  {
    "id": "listening-2026-12-14/q1/no",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should we set up an orientation for people new to the group: what the project is, what we are working on and why, what is asked of people and what a commitment means?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "not_approved",
    "outcome": {
      "votes": 1,
      "ballots": 25,
      "abstain": 0,
      "result": "passed"
    },
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it."
  },
  {
    "id": "listening-2026-12-14/q2/yes",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should we write down our community agreements: how we choose to be with each other, how we handle conflict, harm and repair, and what a commitment and accountability mean?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "LaRahna Hughes",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-14",
      "at": "01:07:37",
      "quote": "How are we choosing to be with each other"
    },
    "seconders": [
      {
        "name": "Lord M.E.G.A Zion",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-14",
          "at": "01:10:10",
          "quote": "exactly what you said, LaRahna"
        }
      },
      {
        "name": "Phahsa",
        "kind": "support",
        "evidence": {
          "kind": "source",
          "label": "Zoom chat, 14 Dec",
          "file": "~/handoff/sessions/2026-12-14/zoom/meeting_saved_new_chat.txt",
          "at": "11:13:07",
          "quote": "The conflict resolution process is essential."
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 22,
      "ballots": 25,
      "abstain": 1,
      "result": "passed"
    },
    "notes": "No one said they seconded it; spoken and chat support only. LaRahna Hughes listed the questions the agreements would answer in the Zoom chat (11:12:14). Waiting for a second after the meeting; seconded on the session page during the review (16 December) by a signed-in participant whose account has no real name, so it is not named here."
  },
  {
    "id": "listening-2026-12-14/q2/no",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should we write down our community agreements: how we choose to be with each other, how we handle conflict, harm and repair, and what a commitment and accountability mean?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "not_approved",
    "outcome": {
      "votes": 2,
      "ballots": 25,
      "abstain": 1,
      "result": "passed"
    },
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it."
  },
  {
    "id": "listening-2026-12-14/q3/yes",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "q3",
    "questionN": 3,
    "questionText": "Should the learning community design a replicable learning cycle on our core ideas (for example one session a month on bridges): a short presentation summed up in one picture, questions to check understanding, practice, homework and a one-pager?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Stefan Berres",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-14",
      "at": "00:51:06",
      "quote": "one reflection just by the name Learning Club"
    },
    "seconders": [
      {
        "name": "Phahsa",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-14",
          "at": "01:02:19",
          "quote": "what Stefan was saying"
        }
      },
      {
        "name": "Renad Baomar",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-14",
          "at": "01:11:21",
          "quote": "I really like the idea of creating a replicable learning journey"
        }
      }
    ],
    "status": "approved",
    "outcome": {
      "votes": 22,
      "ballots": 25,
      "abstain": 1,
      "result": "passed"
    },
    "notes": "No one said they seconded it. The host saw heads nodding (00:54:27). Renad Baomar asked that it suit different generations and learning styles, with young people as a pilot audience. Waiting for a second after the meeting; seconded on the session page during the review (16 December) by a signed-in participant whose account has no real name, so it is not named here."
  },
  {
    "id": "listening-2026-12-14/q3/no",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "q3",
    "questionN": 3,
    "questionText": "Should the learning community design a replicable learning cycle on our core ideas (for example one session a month on bridges): a short presentation summed up in one picture, questions to check understanding, practice, homework and a one-pager?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "not_approved",
    "outcome": {
      "votes": 2,
      "ballots": 25,
      "abstain": 1,
      "result": "passed"
    },
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it."
  },
  {
    "id": "listening-2026-12-14/decided/next-week-review",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "decided",
    "questionN": null,
    "questionText": "Decided in the meeting",
    "option": "next-week-review",
    "optionLabel": "Next week’s opening half hour reviews the four-week experiment and our governance tools, with the community’s feedback",
    "origin": "participant",
    "proposer": "Phahsa",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-14",
      "at": "01:02:19",
      "quote": "I think that we should look into the very system"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-14",
          "at": "01:05:27",
          "quote": "I second that as something we need to focus on"
        }
      }
    ],
    "status": "decided_in_meeting",
    "outcome": null,
    "notes": "The host seconded it and made it next week’s 30-minute opening topic; no one objected. The host had already said next time would evaluate the four-week experiment (00:41:55)."
  },
  {
    "id": "listening-2026-12-14/raised/deepi-live",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "deepi-live",
    "optionLabel": "Deepi Live: a more capable Deepi with a live dashboard, and live languages",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-14",
      "at": "00:57:05",
      "quote": "Hello, everyone. Wow."
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-14",
          "at": "01:01:53",
          "quote": "we can certainly work on making Deepi better"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "Proposed out loud; Lord M.E.G.A Zion will write it up as a proposal (01:01:40). The live language option was first raised with Deepi in the breakout room (00:40:40). Not a ballot option yet."
  },
  {
    "id": "listening-2026-12-14/raised/welcome-team-vetting",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "welcome-team-vetting",
    "optionLabel": "A welcome team for newcomers, and a vetting and evaluation process",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-14",
      "at": "00:02:37",
      "quote": "Right, uh, I'll just briefly head"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Drafts Lord M.E.G.A Zion is preparing, announced before the start; the welcome team is cited on question 1. Not put forward as a ballot option."
  },
  {
    "id": "listening-2026-12-14/raised/steward-guild",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "steward-guild",
    "optionLabel": "Call ourselves “a steward’s guild”",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-14",
      "at": "01:21:09",
      "quote": "That's fine. I don't want to draw too much time"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "A name raised in the book club discussion; the host hopes we decide what to call ourselves by the end of the year (01:20:32). Not a ballot option."
  },
  {
    "id": "listening-2026-12-14/raised/learning-community-hubs",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "learning-community-hubs",
    "optionLabel": "Frame ourselves as “flourishing AI learning community hubs”",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-14",
      "at": "01:22:51",
      "quote": "Yeah, I'll be very brief"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Offered “to see where it lands”, toward network power; not put forward as a ballot option."
  },
  {
    "id": "listening-2026-12-14/raised/hub-and-nodes",
    "session": "listening-2026-12-14",
    "sessionLabel": "14 Dec 2026: Bridges",
    "sessionHref": "/events/listening-2026-12-14",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "hub-and-nodes",
    "optionLabel": "Grow as a hub-and-nodes network of small local groups, like Indivisible",
    "origin": "participant",
    "proposer": "Allison Gustavson",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-14",
      "at": "01:24:20",
      "quote": "Yeah, kind of along those same lines"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Rick Botelho replied that Indivisible lacks fidelity to first principles and that decentralisation needs a central meta-governance (01:26:04); not counted as support. Not a ballot option."
  },
  {
    "id": "listening-2026-12-21/q1/yes",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should we make our weekly session cycle (the session page, the community review, council screening and the vote) available as open source, so members can bring it to other communities they belong to and practise with it there?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Phahsa",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:23:52",
      "quote": "Could I bring this tool"
    },
    "contributors": [
      {
        "name": "Daveed Benjamin",
        "what": "Offered an open-source repository other groups could use, and put it to the room for a second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "01:25:25",
          "quote": "put out a open source"
        }
      },
      {
        "name": "Stefan Berres",
        "what": "In Room 2: our method should be replicated in other communities",
        "evidence": {
          "kind": "source",
          "label": "Deepi’s notes of the breakout rooms, 21 Dec",
          "file": "~/handoff/sessions/2026-12-21/claude-live/rooms-summary.md",
          "quote": "Stefan Berres said the methodology should be replicated"
        }
      }
    ],
    "seconders": [
      {
        "name": "Stefan Berres",
        "kind": "second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "01:26:44",
          "quote": "Yes, I will second it"
        }
      },
      {
        "name": "Lord M.E.G.A Zion",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "01:24:28",
          "quote": "That’s good. I like that."
        }
      }
    ],
    "status": "below_quorum",
    "outcome": {
      "votes": 15,
      "ballots": 17,
      "abstain": 1,
      "result": "below_quorum"
    },
    "notes": "Proposed by Phahsa (host’s correction of the draft, 22 Dec: “the open source question is Phahsa’s proposal”); the host offered an open-source repository for it and asked “Does anyone wanna second it?”. Grew out of Phahsa’s question (01:23:52) and Stefan Berres’s point in Room 2. Deepi’s seconded.json has Daveed Benjamin as proposer; the host’s correction is followed. Right after the second, Zoom heard Phahsa (“I’m checking that”) and Lord M.E.G.A Zion (“Bye”), and the host said “we got seconds and thirds”; those lines are unclear, so they are not counted as seconds. Below quorum (17 voted, 19 needed): carried on to the 28 Dec draft ballot as question 1."
  },
  {
    "id": "listening-2026-12-21/q1/no",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should we make our weekly session cycle (the session page, the community review, council screening and the vote) available as open source, so members can bring it to other communities they belong to and practise with it there?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "below_quorum",
    "outcome": {
      "votes": 1,
      "ballots": 17,
      "abstain": 1,
      "result": "below_quorum"
    },
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it. Below quorum: carried on to the 28 Dec draft ballot."
  },
  {
    "id": "listening-2026-12-21/q2/yes",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should we set measurable goals for the weekly cycle, with benchmarks we check at each retrospective, and a list of what we need AI for and what we need people for?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Phahsa",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:20:59",
      "quote": "Determining what works"
    },
    "seconders": [
      {
        "name": "Leandra Preston",
        "kind": "second",
        "evidence": {
          "kind": "source",
          "label": "Seconded on the 21 Dec session page during the review (public seconds API)",
          "file": "src/data/sessions/2026-12-21-results.json",
          "at": "2026-12-22T23:02:37Z",
          "quote": "Leandra Preston"
        }
      },
      {
        "name": "Lord M.E.G.A Zion",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "01:24:28",
          "quote": "What is the measure of outcomes"
        }
      }
    ],
    "status": "below_quorum",
    "outcome": {
      "votes": 14,
      "ballots": 17,
      "abstain": 0,
      "result": "below_quorum"
    },
    "notes": "No one said they seconded it; the host said it could be a proposal and invited a second in the meeting or on the session page (01:23:34). Deepi’s seconded.json agrees. Phahsa added the list of what we need AI for and what we need people for (01:22:04). Seconded on the session page during the review by Leandra Preston (and by one account with no public name), so it went to screening and the ballot. Below quorum (17 voted, 19 needed): carried on to the 28 Dec draft ballot as question 2."
  },
  {
    "id": "listening-2026-12-21/q2/no",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should we set measurable goals for the weekly cycle, with benchmarks we check at each retrospective, and a list of what we need AI for and what we need people for?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "below_quorum",
    "outcome": {
      "votes": 3,
      "ballots": 17,
      "abstain": 0,
      "result": "below_quorum"
    },
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it. Below quorum: carried on to the 28 Dec draft ballot."
  },
  {
    "id": "listening-2026-12-21/decided/book-club-next-week",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "decided",
    "questionN": null,
    "questionText": "Decided in the meeting",
    "option": "book-club-next-week",
    "optionLabel": "Today goes to the retrospective and the ballot items; the book club on the Applications chapter moves to next week",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "00:31:07",
      "quote": "Let’s do the debrief, and we do the ballots"
    },
    "seconders": [
      {
        "name": "Phahsa",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "00:31:38",
          "quote": "Sounds good"
        }
      },
      {
        "name": "Leandra Preston",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "00:30:55",
          "quote": "I’d be happy to have another week"
        }
      }
    ],
    "status": "decided_in_meeting",
    "outcome": null,
    "notes": "The host asked “Any objections?”; none were raised. Few had read the chapter yet."
  },
  {
    "id": "listening-2026-12-21/raised/who-has-voted",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "who-has-voted",
    "optionLabel": "An easy way to see whether you, and others, have voted, and recognition for early voters",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "00:47:40",
      "quote": "oftentimes, where I may have voted"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "00:51:35",
          "quote": "I think what you’re talking about is good"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "A public list of who has voted (participation only, never how) is already on /pads/ballot-options#voters; the host will look at it this week (00:48:26). A follow-up, not a ballot option."
  },
  {
    "id": "listening-2026-12-21/raised/frameworks-review",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "frameworks-review",
    "optionLabel": "Share Lord M.E.G.A Zion’s frameworks (Spool and agent review) for the council to review",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "00:45:11",
      "quote": "Spool was implemented"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Offered a recorded 45-minute presentation (00:53:24); the host will talk it through first, then put up a page (00:55:45). Not a ballot option."
  },
  {
    "id": "listening-2026-12-21/raised/workflow-dashboard",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "workflow-dashboard",
    "optionLabel": "A dashboard that brings each person’s workflows together for agents to use",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:13:09",
      "quote": "optimizing the workflows"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Reported from Room 2. Not a ballot option."
  },
  {
    "id": "listening-2026-12-21/raised/progress-profile",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "progress-profile",
    "optionLabel": "A game-style progress profile with stages, credits, certificates and badges",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:18:59",
      "quote": "select our character"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Not a ballot option."
  },
  {
    "id": "listening-2026-12-21/raised/shared-vault",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "shared-vault",
    "optionLabel": "A shared vault where anyone can leave work in progress",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:18:59",
      "quote": "have a vault"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "The host said session pad uploads are not indexed and invited a mock-up (01:20:21); not counted as support. Not a ballot option."
  },
  {
    "id": "listening-2026-12-21/raised/practice-rounds",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "practice-rounds",
    "optionLabel": "Practise the cycle with many repetitions, including simulated votes",
    "origin": "participant",
    "proposer": "Phahsa",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:20:59",
      "quote": "cycling around even simulated votes"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Also said in Room 2 (perhaps 40 or 50 votes, Deepi’s notes). Kept out of draft question 2. Not a ballot option."
  },
  {
    "id": "listening-2026-12-21/raised/engage-onboard",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "engage-onboard",
    "optionLabel": "Design how we attract people, onboard them to governance and say what makes a full member",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "00:56:20",
      "quote": "how do you engage people"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Rick Botelho asked for a follow-up discussion, not a decision now. Not a ballot option."
  },
  {
    "id": "listening-2026-12-21/raised/security-vetting",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "security-vetting",
    "optionLabel": "Security and vetting: what “prospect” and “volunteer” mean, and guarding against lobbying by people with capital",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:35:03",
      "quote": "I have two proposals"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Put forward as a proposal at the close; no one spoke for it before the meeting ended. Not a ballot option."
  },
  {
    "id": "listening-2026-12-21/raised/budget",
    "session": "listening-2026-12-21",
    "sessionLabel": "21 Dec 2026: Retrospective on the experiment",
    "sessionHref": "/events/listening-2026-12-21",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "budget",
    "optionLabel": "A budget for the project, with ambassadors and events",
    "origin": "participant",
    "proposer": "Lord M.E.G.A Zion",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:35:03",
      "quote": "We have to focus on a budget"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "The host asked for a written budget proposal for the next meeting (01:36:52); not counted as support. Not a ballot option."
  },
  {
    "id": "listening-2026-12-28/q1/yes",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should we make our weekly session cycle (the session page, the community review, council screening and the vote) available as open source, so members can bring it to other communities they belong to and practise with it there?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Phahsa",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:23:52",
      "quote": "Could I bring this tool"
    },
    "presentedBy": {
      "name": "Daveed Benjamin",
      "evidence": {
        "kind": "transcript",
        "session": "listening-2026-12-28",
        "at": "01:03:44",
        "quote": "These questions will carry over to next week"
      }
    },
    "contributors": [
      {
        "name": "Daveed Benjamin",
        "what": "On 21 Dec, offered an open-source repository other groups could use",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "01:25:25",
          "quote": "put out a open source"
        }
      },
      {
        "name": "Joel Okomoli",
        "what": "Asked whether it shares our method or our content; the host: the process and the code, not our content (01:11:13)",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:10:06",
          "quote": "My question: question one had me thinking"
        }
      }
    ],
    "seconders": [
      {
        "name": "Stefan Berres",
        "kind": "second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "01:26:44",
          "quote": "Yes, I will second it"
        }
      },
      {
        "name": "Lord M.E.G.A Zion",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "01:24:28",
          "quote": "That’s good. I like that."
        }
      }
    ],
    "status": "on_draft_ballot",
    "outcome": null,
    "notes": "Carried over from the 21 Dec ballot (question 1), which fell short of quorum: 15 Yes, 1 No, 1 Abstain of 17 voters, 19 needed (2026-12-21-results.json). The quorum rule carries a question below quorum on to the next week; the host said these would carry over (01:03:44). Worded exactly as on 21 Dec."
  },
  {
    "id": "listening-2026-12-28/q1/no",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "q1",
    "questionN": 1,
    "questionText": "Should we make our weekly session cycle (the session page, the community review, council screening and the vote) available as open source, so members can bring it to other communities they belong to and practise with it there?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "on_draft_ballot",
    "outcome": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it."
  },
  {
    "id": "listening-2026-12-28/q2/yes",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should we set measurable goals for the weekly cycle, with benchmarks we check at each retrospective, and a list of what we need AI for and what we need people for?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Phahsa",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-21",
      "at": "01:20:59",
      "quote": "Determining what works"
    },
    "presentedBy": {
      "name": "Daveed Benjamin",
      "evidence": {
        "kind": "transcript",
        "session": "listening-2026-12-28",
        "at": "01:03:44",
        "quote": "These questions will carry over to next week"
      }
    },
    "seconders": [
      {
        "name": "Leandra Preston",
        "kind": "second",
        "evidence": {
          "kind": "source",
          "label": "Seconded on the 21 Dec session page during the review (public seconds API)",
          "file": "src/data/sessions/2026-12-21-results.json",
          "at": "2026-12-22T23:02:37Z",
          "quote": "Leandra Preston"
        }
      },
      {
        "name": "Lord M.E.G.A Zion",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-21",
          "at": "01:24:28",
          "quote": "What is the measure of outcomes"
        }
      }
    ],
    "status": "on_draft_ballot",
    "outcome": null,
    "notes": "Carried over from the 21 Dec ballot (question 2), which fell short of quorum: 14 Yes, 3 No of 17 voters, 19 needed (2026-12-21-results.json). Seconded on the 21 Dec session page by Leandra Preston. The host said these would carry over (01:03:44). Worded exactly as on 21 Dec."
  },
  {
    "id": "listening-2026-12-28/q2/no",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "q2",
    "questionN": 2,
    "questionText": "Should we set measurable goals for the weekly cycle, with benchmarks we check at each retrospective, and a list of what we need AI for and what we need people for?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "on_draft_ballot",
    "outcome": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it."
  },
  {
    "id": "listening-2026-12-28/q3/yes",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "q3",
    "questionN": 3,
    "questionText": "Should we make it a January objective to set out a first working set of roles (a taxonomy that can be amended later), compiled as a living document from this session’s discussion and brought back to the group to iterate on?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Benn Konsynski",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "01:02:56",
      "quote": "I was agreeing with the point of a January objective"
    },
    "contributors": [
      {
        "name": "Daveed Benjamin",
        "what": "Suggested roles as a January priority, with a mix of set and new roles, and is preparing a roles pad",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:00:35",
          "quote": "make this a priority for January"
        }
      },
      {
        "name": "Rick Botelho",
        "what": "A living document compiled from the AI analysis of this meeting, brought back to iterate on",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:03:25",
          "quote": "as a living document"
        }
      }
    ],
    "seconders": [
      {
        "name": "Rick Botelho",
        "kind": "second",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:03:25",
          "quote": "Yes, I’d like to second that"
        }
      }
    ],
    "status": "on_draft_ballot",
    "outcome": null,
    "notes": "Benn Konsynski said this agreed with the host’s point about a January objective; the host answered “That sounds like a proposal to me. Does someone want to second that?” (01:03:16). Rick Botelho seconded it with the living-document addition, and Benn Konsynski accepted it (01:03:43). Deepi did not join this meeting, so there is no seconded.json to compare."
  },
  {
    "id": "listening-2026-12-28/q3/no",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "q3",
    "questionN": 3,
    "questionText": "Should we make it a January objective to set out a first working set of roles (a taxonomy that can be amended later), compiled as a living document from this session’s discussion and brought back to the group to iterate on?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "on_draft_ballot",
    "outcome": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it."
  },
  {
    "id": "listening-2026-12-28/q4/yes",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "q4",
    "questionN": 4,
    "questionText": "Should we remove the quorum requirement from our ballots, so that each question is decided by the votes cast, however many people vote?",
    "option": "yes",
    "optionLabel": "Yes",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "01:08:38",
      "quote": "Then I would like to propose that we have a vote on abolishing the quorum requirement"
    },
    "contributors": [
      {
        "name": "Stefan Berres",
        "what": "What matters is not the quorum but whether enough of those voting yes will help carry it out",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:07:19",
          "quote": "I would not only ask those"
        }
      }
    ],
    "seconders": [],
    "status": "on_draft_ballot",
    "outcome": null,
    "notes": "No one said they seconded it. The host said “I took what you said about the quorum as being a second to what Rick said” to Joel Okomoli (01:12:25), but Joel Okomoli only agreed in part and argued for giving it time and keeping a threshold (01:10:06, 01:13:56), so no second is recorded and the draft question waits for a second during the review (host to confirm with Joel Okomoli). Governs the quorum setting: if it passes, no quorum."
  },
  {
    "id": "listening-2026-12-28/q4/no",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "q4",
    "questionN": 4,
    "questionText": "Should we remove the quorum requirement from our ballots, so that each question is decided by the votes cast, however many people vote?",
    "option": "no",
    "optionLabel": "No",
    "origin": "standard",
    "proposer": null,
    "proposerEvidence": null,
    "seconders": [],
    "status": "on_draft_ballot",
    "outcome": null,
    "notes": "The standard \"No\" of a Yes/No question; nobody proposes it."
  },
  {
    "id": "listening-2026-12-28/raised/year-in-review-summary",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "year-in-review-summary",
    "optionLabel": "A short, benefit-focused executive summary of the year for newcomers, with a second document for the details",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "00:27:34",
      "quote": "I have a suggestion, because"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "00:28:44",
          "quote": "Point well taken"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "The host agreed to put a year-in-review page together before the end of the year (00:28:44, 00:29:18): a follow-up, not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/professional-development",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "professional-development",
    "optionLabel": "A professional development series (for example on using Canopi well) as an attractor",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "00:33:15",
      "quote": "One thing you could offer people"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "00:34:02",
          "quote": "Absolutely. I’m playing with that idea"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "The host is trying one-page learning pads. Not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/roles-co-design",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "roles-co-design",
    "optionLabel": "A session where everyone co-designs the language of roles",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "00:40:11",
      "quote": "You could have a session where you involve everyone"
    },
    "seconders": [
      {
        "name": "Phahsa",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "00:45:27",
          "quote": "And I like what you said about having workshops"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "Part of the roles discussion; question 3 covers a first working set of roles. Not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/governance-council-role",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "governance-council-role",
    "optionLabel": "A governance council at the centre of the roles: committed people for an agreed block of time",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "00:43:30",
      "quote": "One that I think should be in the center is the governance council"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/meta-network-council",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "meta-network-council",
    "optionLabel": "A meta-network council of liaisons to other networks and organizations",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "00:46:15",
      "quote": "have a meta-network council"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/roles-session-survey",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "roles-session-survey",
    "optionLabel": "A session, or a survey, where people choose their roles, perhaps with a new version of the rings diagram",
    "origin": "participant",
    "proposer": "Salwa El Mais",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "00:57:13",
      "quote": "Salwa said, let’s make a session"
    },
    "presentedBy": {
      "name": "Daveed Benjamin",
      "evidence": {
        "kind": "transcript",
        "session": "listening-2026-12-28",
        "at": "00:57:13",
        "quote": "Salwa said, let’s make a session"
      }
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "Written in the Zoom chat, which did not arrive as a file; known only from the host reading it out (00:57:13). Not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/three-per-role",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "three-per-role",
    "optionLabel": "Three people share each role, taking turns and keeping the load light",
    "origin": "host",
    "proposer": "Daveed Benjamin",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "01:00:35",
      "quote": "any role could have three people"
    },
    "seconders": [
      {
        "name": "Rick Botelho",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:02:14",
          "quote": "I think it’s a brilliant idea to have cells"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "An idea from earlier in the year, recalled by the host. Not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/yes-and-help",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "yes-and-help",
    "optionLabel": "When voting Yes, a way to say “yes, and I will help carry it out”",
    "origin": "participant",
    "proposer": "Stefan Berres",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "01:07:19",
      "quote": "also ask those who said yes how they would help implement it"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:07:43",
          "quote": "I think that’s an editorial thing"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "The host called it editorial and said we can add it (01:07:43): a follow-up, not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/no-voters-why",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "no-voters-why",
    "optionLabel": "Invite people who vote No to say why (optional)",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "01:06:18",
      "quote": "when somebody says no, also ask them why"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:07:43",
          "quote": "we can implement those"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "The host called it editorial and said we can add it (01:07:43): a follow-up, not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/learning-design-council",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "learning-design-council",
    "optionLabel": "A learning design council of six to ten people who plan the learning experience with the host before major events",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "01:08:38",
      "quote": "a small cadre of maybe six to ten people"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "The host answered “Sounds good” (01:09:57) to the whole turn, which also held the quorum proposal; not counted as support. Not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/engagement-repository",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "engagement-repository",
    "optionLabel": "A repository that tracks engagement and contributions, including engagement in each role",
    "origin": "participant",
    "proposer": "Phahsa",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "01:20:35",
      "quote": "I think there should be a repository to track engagement"
    },
    "seconders": [
      {
        "name": "Daveed Benjamin",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:22:24",
          "quote": "Let’s make sure that happens"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "The host will audit what is captured today (01:22:24): a follow-up, not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/examples-case-studies",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "examples-case-studies",
    "optionLabel": "Collect examples, instances and case studies as a sidebar to the vocabulary and the glossary",
    "origin": "participant",
    "proposer": "Benn Konsynski",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "01:27:52",
      "quote": "We might collect instances, examples and fragments"
    },
    "seconders": [
      {
        "name": "Leandra Preston",
        "kind": "support",
        "evidence": {
          "kind": "transcript",
          "session": "listening-2026-12-28",
          "at": "01:28:44",
          "quote": "The examples all seem valuable"
        }
      }
    ],
    "status": "proposed",
    "outcome": null,
    "notes": "Listed under open questions. Not a ballot option."
  },
  {
    "id": "listening-2026-12-28/raised/canopi-registered-vote",
    "session": "listening-2026-12-28",
    "sessionLabel": "28 Dec 2026: Year in retrospect",
    "sessionHref": "/events/listening-2026-12-28",
    "question": "raised",
    "questionN": null,
    "questionText": "Raised, not on the draft ballot",
    "option": "canopi-registered-vote",
    "optionLabel": "Anyone registered on Canopi can vote",
    "origin": "participant",
    "proposer": "Rick Botelho",
    "proposerEvidence": {
      "kind": "transcript",
      "session": "listening-2026-12-28",
      "at": "01:19:04",
      "quote": "if you registered on Canopi, you can vote"
    },
    "seconders": [],
    "status": "proposed",
    "outcome": null,
    "notes": "The host said that is roughly how it works now (01:19:14). Not a ballot option."
  }
];
