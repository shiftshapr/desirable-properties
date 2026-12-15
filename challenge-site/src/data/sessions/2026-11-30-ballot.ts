import { setting } from '@/lib/process-settings';
import { quorumVotes } from '@/lib/process-settings-core';
import type { BallotDefinition, BallotQuestion } from '@/lib/ballots/ballot-core';

/**
 * Ballot of the 30 Nov 2026 listening session (page /events/listening-2026-11-30). Questions, options, labels and
 * context notes are the draft ballot's, verbatim (src/data/sessions/2026-11-30-draft.json, `ballot.questions`);
 * scripts/ballot-2026-11-30.test.mjs checks they match, so a host correction to the draft must be made here too.
 * Question and option keys are stored with each vote: never change a key once the ballot has opened.
 *
 * Opens as the 23 Nov ballot did, with no release at the close: voting opens when council screening closes
 * (Thu 3 Dec 8:40 PM PT), with only the questions that had no standing objection then (screenedBy); held-back
 * questions are shown with the objections and are not votable. It runs VOTING_PERIOD_HOURS (72, voted 16 Nov).
 * The times are literals so plain Node scripts can load this file; the tests check them against
 * reviewTimes(SESSION_2026_11_30.draftVisibleAt) and the screening definition (SCREENING_2026_11_30.closesAt).
 * The ballot is registered with the vote store (Gov Hub) on first use after the close, never before.
 *
 * First ballot with a quorum: 25% of the voting body (23 Nov ballot, question 1; QUORUM_SHARE_OF_VOTING_BODY).
 * The host said in the 30 Nov meeting (00:41:58) that questions on a ballot without quorum carry on to the next week.
 */

const YES_NO = [
  { key: 'yes', label: 'Yes' },
  { key: 'no', label: 'No' },
  { key: 'abstain', label: 'Abstain' },
];

const QUESTIONS: BallotQuestion[] = [
  {
    key: 'q1',
    n: 1,
    kind: 'yes_no',
    context: "Version 1.0 was published on 13 November. The proposal: Version 1.1 frozen on 14 December, published by 31 December 2026 (free online and as a PDF, with a print-on-demand paperback on sale) with an ISBN, and entered for the 2027 Nautilus Book Awards, which require a 2025 or 2026 publication date. Co-editors decide their open proposals before the freeze; anything left by 15 December goes to the council; what misses the freeze goes to Version 1.2. There are costs for the ISBN and the award entry.",
    question: "Should Version 1.1 be frozen on 14 December, published by 31 December 2026 and entered for the 2027 Nautilus Book Awards?",
    options: YES_NO,
  },
  {
    key: 'q2',
    n: 2,
    kind: 'yes_no',
    context: "the book may earn money from sales or prizes. Nothing says yet where it goes. Questions 2, 3 and 4 can all pass.",
    question: "Should revenue from the book go to the Meta-Layer Initiative, managed by the council, to pay or reimburse costs such as ISBNs and award entries?",
    options: YES_NO,
  },
  {
    key: 'q3',
    n: 3,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "proposed so that the community grows beyond the people already here.",
    question: "Should part of any revenue from the book fund outreach, including incentives for people who bring others in?",
    options: YES_NO,
  },
  {
    key: 'q4',
    n: 4,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "no one is paid for work on the book.",
    question: "Should a small part of any revenue go to thanking people who give a lot of time, as a token rather than a salary?",
    options: YES_NO,
  },
  {
    key: 'q5',
    n: 5,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "the book has no promotion plan yet.",
    question: "Should the book have ambassadors who host side events in their communities and share educational content around its launch?",
    options: YES_NO,
  },
  {
    key: 'q6',
    n: 6,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "the book is free online, and the book club meets inside the Monday session.",
    question: "Should we explore a membership community of practice around the book, with a small monthly contribution and small-group discussion of a chapter a week?",
    options: YES_NO,
  },
  {
    key: 'q7',
    n: 7,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "the book club meets inside the Monday session. Renad Baomar will write a first step for review.",
    question: "Should we explore turning the book club into an ongoing global learning community online, starting with a pilot?",
    options: YES_NO,
  },
  {
    key: 'q8',
    n: 8,
    kind: 'yes_no',
    context: "the rights in The Metaweb’s digital bill of rights are implicit in the desirable properties but are not discussed in the book. Claude has drafted the chapter; next week’s book club reads it.",
    question: "Should Version 1.1 add a Rights chapter, after the Introduction and before DP1, that maps rights to the desirable properties?",
    options: YES_NO,
  },
  {
    key: 'q9',
    n: 9,
    kind: 'yes_no',
    context: "the book has no chapter of worked examples across several DPs.",
    question: "Should the book add a chapter of cross-DP use cases and pilot demonstrations, as examples of what becomes possible?",
    options: YES_NO,
  },
];

/** Thu 3 Dec 2026, 8:40 PM PT (4 Dec 04:40 UTC): the close of council screening (SCREENING_2026_11_30.closesAt). */
const OPENS_AT = '2026-12-04T04:40:00.000Z';
/** Sun 6 Dec 2026, 8:40 PM PT (7 Dec 04:40 UTC): VOTING_PERIOD_HOURS (72) later. */
const CLOSES_AT = '2026-12-07T04:40:00.000Z';

/** The voting body: the people the session emails go to (76 for the 30 Nov review-open email, 1 Dec 2026). */
export const VOTING_BODY_2026_11_30 = 76;
/** 25% of the voting body, rounded up: 19 votes. */
export const QUORUM_2026_11_30 = quorumVotes(setting('quorum', OPENS_AT), VOTING_BODY_2026_11_30) as number;

export const BALLOT_2026_11_30: BallotDefinition = {
  slug: 'listening-2026-11-30',
  title: 'Ballot: DP Listening Experiment 2/4, 30 November 2026',
  pagePath: '/events/listening-2026-11-30',
  opensAt: OPENS_AT,
  closesAt: CLOSES_AT,
  voterBody: 'Anyone signed in to desirableproperties.org can vote, one vote per account.',
  approval: 'two_tier',
  screenedBy: 'listening-2026-11-30',
  quorum: { votes: QUORUM_2026_11_30, votingBody: VOTING_BODY_2026_11_30 },
  rules: [
    'Who votes: anyone with a signed-in account on desirableproperties.org, one vote per account.',
    'What is on the ballot: every draft question that had no standing objection from the interim council when screening closed (24 hours after the review). A question held back by the council is shown with the objections and reasons, and is not voted on.',
    'Yes/No questions use the approval rule chosen on the 16 November ballot: of the Yes and No votes, 60% or more Yes passes the question; 50% to under 60% keeps it open for review; under 50% does not pass.',
    'Abstain is counted but does not decide.',
    `Quorum: 25% of the voting body, chosen on the 23 November ballot. The voting body is the ${VOTING_BODY_2026_11_30} people the session emails go to, so the quorum is ${QUORUM_2026_11_30} votes. If fewer vote, the questions carry on to the next week.`,
    'Voting lasts 72 hours, as chosen on the 16 November ballot. You can change your votes until the ballot closes.',
    'Results are published on this page after the close.',
  ],
  questions: QUESTIONS,
};
