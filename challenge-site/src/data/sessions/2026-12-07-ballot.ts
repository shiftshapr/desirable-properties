import type { BallotQuestion } from '@/lib/ballots/ballot-core';
import type { BallotTemplate } from '@/lib/sessions/session-state-core';
import { setting } from '@/lib/process-settings';
import { describeValue, quorumVotes } from '@/lib/process-settings-core';

/**
 * Ballot of the 7 Dec 2026 listening session (page /events/listening-2026-12-07). Questions, options, labels and
 * context notes are the draft ballot's, verbatim (src/data/sessions/2026-12-07-draft.json, `ballot.questions`);
 * scripts/ballot-2026-12-07.test.mjs checks they match, so a host correction to the draft must be made here too.
 * Question and option keys are stored with each vote: never change a key once the ballot has opened.
 *
 * No opensAt/closesAt: the draft is pending host approval. Once the host opens the review (from /admin or in code),
 * registry.ts gives the ballot its times: it opens at the council screening close and runs VOTING_PERIOD_HOURS (72).
 * Question 1 is multi-select (kind 'approval'): tick any of the options, each decided on its own.
 */

const YES_NO = [
  { key: 'yes', label: 'Yes' },
  { key: 'no', label: 'No' },
  { key: 'abstain', label: 'Abstain' },
];

const choice = (labels: string[]) => [
  ...labels.map((label, i) => ({ key: String.fromCharCode(97 + i), label })),
  { key: 'abstain', label: 'Abstain' },
];

const QUESTIONS: BallotQuestion[] = [
  {
    key: 'q1',
    n: 1,
    kind: 'approval',
    context: "nothing says yet what kind of community we are. A learning community learns together in the open and revises its work as it learns. A steward community takes responsibility for something shared that it does not own (the Desirable Properties, the book, our record), with duties as well as rights. A guild is a community of practice with stages, shared standards and member roles, and the risk of gatekeeping if the door does not stay open. Tick every description that fits; each is decided on its own.",
    question: "What are we? Tick every description that fits.",
    options: choice(["A learning community", "A steward community", "A guild"]),
  },
  {
    key: 'q2',
    n: 2,
    kind: 'yes_no',
    context: "today anyone who takes part counts the same. The proposal: anyone who shares our aims and takes part is a member in principle; a member has gone through a process. How someone becomes a member, and which roles are for members only, would be worked out afterwards. Who can vote is not part of this question.",
    question: "Should we have two kinds of membership: members in principle (anyone who shares our aims and takes part) and members (who have gone through a process)?",
    options: YES_NO,
  },
  {
    key: 'q3',
    n: 3,
    kind: 'choice',
    context: "we have no agreed name. Whichever wins is shown with the line “Open to everyone as a member in principle; members join through a process”, and is reviewed by ballot when Version 1.1 is published, or by 31 March 2027 at the latest. This was on the agenda but not discussed in the meeting.",
    question: "Which organizing name should we use for now?",
    options: choice(["Meta-Layer Guild", "Meta-Layer Stewards", "Desirable Properties Community"]),
  },
  {
    key: 'q4',
    n: 4,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "the process runs as one group. The idea: other groups could run the same process for themselves and learn from each other, so the work does not depend on one group. The host said it is not for before Version 1.1.",
    question: "Should we explore, after Version 1.1, designing our process so that other groups can replicate it, for example small groups that start their own communities and keep learning from each other?",
    options: YES_NO,
  },
];

/** The voting body: the people the session emails go to (76 at the 30 Nov review opening; update when the review opens if the list has grown). */
export const VOTING_BODY_2026_12_07 = 76;
/** The quorum in process-settings.json (25% of the voting body since the 23 Nov ballot, question 1), rounded up. */
const QUORUM_RULE = setting('quorum');
export const QUORUM_2026_12_07 = quorumVotes(QUORUM_RULE, VOTING_BODY_2026_12_07) as number;

export const BALLOT_2026_12_07: BallotTemplate = {
  slug: 'listening-2026-12-07',
  title: 'Ballot: DP Listening Experiment 3/4, 7 December 2026',
  pagePath: '/events/listening-2026-12-07',
  voterBody: 'Anyone signed in to desirableproperties.org can vote, one vote per account.',
  approval: 'two_tier',
  screenedBy: 'listening-2026-12-07',
  quorum: { votes: QUORUM_2026_12_07, votingBody: VOTING_BODY_2026_12_07 },
  rules: [
    'Who votes: anyone with a signed-in account on desirableproperties.org, one vote per account.',
    'What is on the ballot: every draft question that had no standing objection from the interim council when screening closed (24 hours after the review). A question held back by the council is shown with the objections and reasons, and is not voted on.',
    'Yes/No questions use the approval rule chosen on the 16 November ballot: of the Yes and No votes, 60% or more Yes passes the question; 50% to under 60% keeps it open for review; under 50% does not pass.',
    'Question 1 is multi-select: tick every option that fits, or Abstain. Each option is decided on its own under the same rule, out of the voters who did not abstain.',
    'Question 3 is a choice: the option with the most votes wins.',
    'Abstain is counted but does not decide.',
    `Quorum: ${describeValue('quorum', QUORUM_RULE)}, chosen on the 23 November ballot. The voting body is the ${VOTING_BODY_2026_12_07} people the session emails go to, so the quorum is ${QUORUM_2026_12_07} votes. If fewer vote, the questions carry on to the next week.`,
    'Voting lasts 72 hours, as chosen on the 16 November ballot. You can change your votes until the ballot closes.',
    'Results are published on this page after the close.',
  ],
  questions: QUESTIONS,
};
