import type { BallotQuestion } from '@/lib/ballots/ballot-core';
import type { BallotTemplate } from '@/lib/sessions/session-state-core';
import { setting } from '@/lib/process-settings';
import { describeValue, quorumVotes } from '@/lib/process-settings-core';

/**
 * Ballot of the 14 Dec 2026 listening session (page /events/listening-2026-12-14). Questions, options, labels and
 * context notes are the draft ballot's, verbatim (src/data/sessions/2026-12-14-draft.json, `ballot.questions`);
 * scripts/ballot-2026-12-14.test.mjs checks they match, so a host correction to the draft must be made here too.
 * Question and option keys are stored with each vote: never change a key once the ballot has opened.
 *
 * No opensAt/closesAt: the draft is pending host approval. Once the review opens (the session state, /admin →
 * Sessions), registry.ts gives the ballot its times: it opens at the council screening close and runs the voting period
 * in process-settings.json. Approval rule and quorum come from the process settings too; nothing here types a value.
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
    label: 'Participant proposal',
    context: "people new to the group have no orientation; the people page of introductions is the only one. LaRahna Hughes, new this week, asked for a space to understand what the project is, what is asked of people and what a commitment means before taking part. Ways raised in the meeting: one session a month for orienting new members, and a welcome team. How it would run would be worked out afterwards.",
    question: "Should we set up an orientation for people new to the group: what the project is, what we are working on and why, what is asked of people and what a commitment means?",
    options: YES_NO,
  },
  {
    key: 'q2',
    n: 2,
    kind: 'yes_no',
    label: 'Participant proposal',
    context: "we have no written agreements on how we work together. LaRahna Hughes said a community needs these foundations before people commit their time and energy. Who drafts the agreements and how they are adopted would be worked out afterwards.",
    question: "Should we write down our community agreements: how we choose to be with each other, how we handle conflict, harm and repair, and what a commitment and accountability mean?",
    options: YES_NO,
  },
  {
    key: 'q3',
    n: 3,
    kind: 'yes_no',
    label: 'Participant proposal',
    context: "sessions present an idea once and move on. The 30 November ballot passed exploring a global learning community, and the 7 December ballot passed exploring, after Version 1.1, a process other groups can replicate. The proposal: a learning format that this group and new groups could use, with each idea repeated each month.",
    question: "Should the learning community design a replicable learning cycle on our core ideas (for example one session a month on bridges): a short presentation summed up in one picture, questions to check understanding, practice, homework and a one-pager?",
    options: YES_NO,
  },
];

/** The voting body: the people the session emails go to (76 at the 7 Dec ballot; update when the review opens if the list has grown). */
export const VOTING_BODY_2026_12_14 = 76;
const QUORUM_RULE = setting('quorum');
/** Null when the process settings have no quorum. */
export const QUORUM_2026_12_14 = quorumVotes(QUORUM_RULE, VOTING_BODY_2026_12_14);
const APPROVAL = setting('approvalRule');
const VOTING_HOURS = setting('votingPeriodHours');

function approvalRuleText(): string {
  if (APPROVAL.rule === 'two_tier')
    return `Each question uses the approval rule in the process settings: of the Yes and No votes, ${APPROVAL.passPercent}% or more Yes passes the question; ${APPROVAL.openPercent}% to under ${APPROVAL.passPercent}% keeps it open for review; under ${APPROVAL.openPercent}% does not pass.`;
  return `Each question uses the approval rule in the process settings: ${describeValue('approvalRule', APPROVAL)}.`;
}

export const BALLOT_2026_12_14: BallotTemplate = {
  slug: 'listening-2026-12-14',
  title: 'Ballot: DP Listening Experiment 4/4, 14 December 2026',
  pagePath: '/events/listening-2026-12-14',
  voterBody: 'Anyone signed in to desirableproperties.org can vote, one vote per account.',
  ...(APPROVAL.rule === 'two_tier'
    ? { approval: 'two_tier' as const, twoTier: { passPercent: APPROVAL.passPercent, openPercent: APPROVAL.openPercent } }
    : { approval: 'plurality' as const }),
  screenedBy: 'listening-2026-12-14',
  ...(QUORUM_2026_12_14 != null ? { quorum: { votes: QUORUM_2026_12_14, votingBody: VOTING_BODY_2026_12_14 } } : {}),
  rules: [
    'Who votes: anyone with a signed-in account on desirableproperties.org, one vote per account.',
    'What is on the ballot: every draft question that had no standing objection from the interim council when screening closed. A question held back by the council is shown with the objections and reasons, and is not voted on.',
    approvalRuleText(),
    'Abstain is counted but does not decide.',
    QUORUM_2026_12_14 != null
      ? `Quorum: ${describeValue('quorum', QUORUM_RULE)}. The voting body is the ${VOTING_BODY_2026_12_14} people the session emails go to, so the quorum is ${QUORUM_2026_12_14} votes. If fewer vote, the questions carry on to the next week.`
      : `Quorum: ${describeValue('quorum', QUORUM_RULE)}.`,
    `Voting lasts ${VOTING_HOURS} hours, the voting period in the process settings. You can change your votes until the ballot closes.`,
    'Results are published on this page after the close.',
  ],
  questions: QUESTIONS,
};
