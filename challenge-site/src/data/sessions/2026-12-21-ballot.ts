import type { BallotQuestion } from '@/lib/ballots/ballot-core';
import type { BallotTemplate } from '@/lib/sessions/session-state-core';
import { setting } from '@/lib/process-settings';
import { describeValue, quorumVotes } from '@/lib/process-settings-core';

/**
 * Ballot of the 21 Dec 2026 listening session (page /events/listening-2026-12-21). Questions, options, labels and
 * context notes are the draft ballot's, verbatim (src/data/sessions/2026-12-21-draft.json, `ballot.questions`);
 * scripts/ballot-2026-12-21.test.mjs checks they match, so a host correction to the draft must be made here too.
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
    label: "Participant proposal",
    context: "the 7 December ballot passed exploring, after Version 1.1, a process other groups can replicate, and the 14 December ballot passed a replicable learning cycle on our core ideas; neither makes our tools available to other groups. Phahsa asked whether members could bring the tool into a community they belong to and practise voting with it there (01:23:52), and in the breakout rooms Stefan Berres said our method should be replicated in other communities. How and when the cycle is packaged would be worked out afterwards.",
    question: "Should we make our weekly session cycle (the session page, the community review, council screening and the vote) available as open source, so members can bring it to other communities they belong to and practise with it there?",
    options: YES_NO,
  },
  {
    key: 'q2',
    n: 2,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "the four-week experiment set no goals in advance, so this retrospective could only ask whether it worked. Phahsa said knowing what works depends on knowing whether we reached our goals, that some of this can be measured (what does reaching 75% of a goal mean?), and that this is community-based participatory research. Which goals and benchmarks would be worked out afterwards.",
    question: "Should we set measurable goals for the weekly cycle, with benchmarks we check at each retrospective, and a list of what we need AI for and what we need people for?",
    options: YES_NO,
  },
];

/** The voting body: the people the session emails go to (76 at the 14 Dec ballot; update when the review opens if the list has grown). */
export const VOTING_BODY_2026_12_21 = 76;
const QUORUM_RULE = setting('quorum');
/** Null when the process settings have no quorum. */
export const QUORUM_2026_12_21 = quorumVotes(QUORUM_RULE, VOTING_BODY_2026_12_21);
const APPROVAL = setting('approvalRule');
const VOTING_HOURS = setting('votingPeriodHours');

function approvalRuleText(): string {
  if (APPROVAL.rule === 'two_tier')
    return `Each question uses the approval rule in the process settings: of the Yes and No votes, ${APPROVAL.passPercent}% or more Yes passes the question; ${APPROVAL.openPercent}% to under ${APPROVAL.passPercent}% keeps it open for review; under ${APPROVAL.openPercent}% does not pass.`;
  return `Each question uses the approval rule in the process settings: ${describeValue('approvalRule', APPROVAL)}.`;
}

export const BALLOT_2026_12_21: BallotTemplate = {
  slug: 'listening-2026-12-21',
  title: 'Ballot: DP Listening Session, 21 December 2026',
  pagePath: '/events/listening-2026-12-21',
  voterBody: 'Anyone signed in to desirableproperties.org can vote, one vote per account.',
  ...(APPROVAL.rule === 'two_tier'
    ? { approval: 'two_tier' as const, twoTier: { passPercent: APPROVAL.passPercent, openPercent: APPROVAL.openPercent } }
    : { approval: 'plurality' as const }),
  screenedBy: 'listening-2026-12-21',
  ...(QUORUM_2026_12_21 != null ? { quorum: { votes: QUORUM_2026_12_21, votingBody: VOTING_BODY_2026_12_21 } } : {}),
  rules: [
    'Who votes: anyone with a signed-in account on desirableproperties.org, one vote per account.',
    'What is on the ballot: every draft question that had no standing objection from the interim council when screening closed. A question held back by the council is shown with the objections and reasons, and is not voted on.',
    approvalRuleText(),
    'Abstain is counted but does not decide.',
    QUORUM_2026_12_21 != null
      ? `Quorum: ${describeValue('quorum', QUORUM_RULE)}. The voting body is the ${VOTING_BODY_2026_12_21} people the session emails go to, so the quorum is ${QUORUM_2026_12_21} votes. If fewer vote, the questions carry on to the next week.`
      : `Quorum: ${describeValue('quorum', QUORUM_RULE)}.`,
    `Voting lasts ${VOTING_HOURS} hours, the voting period in the process settings. You can change your votes until the ballot closes.`,
    'Results are published on this page after the close.',
  ],
  questions: QUESTIONS,
};
