import type { BallotQuestion } from '@/lib/ballots/ballot-core';
import type { BallotTemplate } from '@/lib/sessions/session-state-core';
import { setting } from '@/lib/process-settings';
import { describeValue, quorumVotes } from '@/lib/process-settings-core';

/**
 * Ballot of the 28 Dec 2026 listening session (page /events/listening-2026-12-28). Questions, options, labels and
 * context notes are the draft ballot's, verbatim (src/data/sessions/2026-12-28-draft.json, `ballot.questions`);
 * scripts/ballot-2026-12-28.test.mjs checks they match, so a host correction to the draft must be made here too.
 * Question and option keys are stored with each vote: never change a key once the ballot has opened.
 *
 * No opensAt/closesAt: the draft is pending host approval. Once the review opens (the session state, /admin →
 * Sessions), registry.ts gives the ballot its times: it opens at the council screening close and runs the voting period
 * in process-settings.json. Approval rule and quorum come from the process settings too; nothing here types a value.
 *
 * Questions 1 and 2 are the 21 Dec ballot's, carried on because that ballot fell short of quorum (its results, 2026-12-21-results.json).
 * Question 4 governs the quorum setting: if it passes, scripts/apply-process-settings.mjs sets no quorum from the publish time.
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
    context: "carried over from the 21 December ballot, which fell short of quorum (17 voted; the quorum was 19). Of the votes cast, 15 were Yes, 1 No and 1 Abstain. A question below quorum carries on to the next week, and the host said so in this meeting (01:03:44). Proposed by Phahsa on 21 December and seconded by Stefan Berres. Asked whether it means our method or our content (Joel Okomoli, 01:10:06), the host said it is the process and the code, which other groups could adjust to their own needs, not our content (01:11:13).",
    question: "Should we make our weekly session cycle (the session page, the community review, council screening and the vote) available as open source, so members can bring it to other communities they belong to and practise with it there?",
    options: YES_NO,
  },
  {
    key: 'q2',
    n: 2,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "carried over from the 21 December ballot, which fell short of quorum (17 voted; the quorum was 19). Of the votes cast, 14 were Yes and 3 No. A question below quorum carries on to the next week, and the host said so in this meeting (01:03:44). Proposed by Phahsa on 21 December and seconded on the session page during that review. Which goals and benchmarks would be worked out afterwards.",
    question: "Should we set measurable goals for the weekly cycle, with benchmarks we check at each retrospective, and a list of what we need AI for and what we need people for?",
    options: YES_NO,
  },
  {
    key: 'q3',
    n: 3,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "the host said roles are at the forefront for early 2027 and suggested them as a January priority, with a mix of set roles and new roles people bring; the host is putting together a roles pad from what we have (00:40:44, 01:00:35). Benn Konsynski proposed a January objective of at least a primary, amendable taxonomy of roles (01:02:56), and Rick Botelho seconded it as a living document compiled from the AI analysis of this meeting and brought back to iterate on (01:03:25). Which roles go in would be worked out afterwards.",
    question: "Should we make it a January objective to set out a first working set of roles (a taxonomy that can be amended later), compiled as a living document from this session’s discussion and brought back to the group to iterate on?",
    options: YES_NO,
  },
  {
    key: 'q4',
    n: 4,
    kind: 'yes_no',
    label: "Participant proposal",
    context: "the 23 November ballot set a quorum for our ballots, a share of the voting body. The 21 December ballot was the first to fall short of it (17 of the 19 votes needed), so its questions carry on to this week. Rick Botelho proposed a vote on abolishing the quorum requirement: it puts things on pause and can hold back a few people who want to act (01:05:54, 01:08:38, 01:14:08). Joel Okomoli said the quorum took a long time to decide, that more time lets others weigh in, and that without a threshold nine voters could decide (01:10:06, 01:13:56). If it passes, ballots that open after the result is published have no quorum.",
    question: "Should we remove the quorum requirement from our ballots, so that each question is decided by the votes cast, however many people vote?",
    options: YES_NO,
    governs: { setting: 'quorum', ifPassed: { kind: 'none' } },
  },
];

/** The voting body: the people the session emails go to (76 at the 21 Dec ballot; update when the review opens if the list has grown). */
export const VOTING_BODY_2026_12_28 = 76;
const QUORUM_RULE = setting('quorum');
/** Null when the process settings have no quorum. */
export const QUORUM_2026_12_28 = quorumVotes(QUORUM_RULE, VOTING_BODY_2026_12_28);
const APPROVAL = setting('approvalRule');
const VOTING_HOURS = setting('votingPeriodHours');

function approvalRuleText(): string {
  if (APPROVAL.rule === 'two_tier')
    return `Each question uses the approval rule in the process settings: of the Yes and No votes, ${APPROVAL.passPercent}% or more Yes passes the question; ${APPROVAL.openPercent}% to under ${APPROVAL.passPercent}% keeps it open for review; under ${APPROVAL.openPercent}% does not pass.`;
  return `Each question uses the approval rule in the process settings: ${describeValue('approvalRule', APPROVAL)}.`;
}

export const BALLOT_2026_12_28: BallotTemplate = {
  slug: 'listening-2026-12-28',
  title: 'Ballot: DP Listening Session, 28 December 2026',
  pagePath: '/events/listening-2026-12-28',
  voterBody: 'Anyone signed in to desirableproperties.org can vote, one vote per account.',
  ...(APPROVAL.rule === 'two_tier'
    ? { approval: 'two_tier' as const, twoTier: { passPercent: APPROVAL.passPercent, openPercent: APPROVAL.openPercent } }
    : { approval: 'plurality' as const }),
  screenedBy: 'listening-2026-12-28',
  ...(QUORUM_2026_12_28 != null ? { quorum: { votes: QUORUM_2026_12_28, votingBody: VOTING_BODY_2026_12_28 } } : {}),
  rules: [
    'Who votes: anyone with a signed-in account on desirableproperties.org, one vote per account.',
    'What is on the ballot: every draft question that had no standing objection from the interim council when screening closed. A question held back by the council is shown with the objections and reasons, and is not voted on.',
    approvalRuleText(),
    'Abstain is counted but does not decide.',
    QUORUM_2026_12_28 != null
      ? `Quorum: ${describeValue('quorum', QUORUM_RULE)}. The voting body is the ${VOTING_BODY_2026_12_28} people the session emails go to, so the quorum is ${QUORUM_2026_12_28} votes. If fewer vote, the questions carry on to the next week.`
      : `Quorum: ${describeValue('quorum', QUORUM_RULE)}.`,
    `Voting lasts ${VOTING_HOURS} hours, the voting period in the process settings. You can change your votes until the ballot closes.`,
    'Results are published on this page after the close.',
  ],
  questions: QUESTIONS,
};
