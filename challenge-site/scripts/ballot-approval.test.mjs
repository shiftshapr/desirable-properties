// Approval (multi-select) ballot questions: tick any of the options, each option decided on its own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyApproval,
  approvalAnswer,
  checkDefinition,
  handleBallotGet,
  handleBallotPost,
  outcomeText,
  parseVotes,
  storeVotes,
  tallyBallot,
} from '../src/lib/ballots/ballot-core.ts';
import { outcomeTone } from '../src/lib/ballots/ballot-history-core.ts';
import { adoptedText } from '../src/lib/sessions/series-rules-core.ts';

const WHAT = {
  key: 'q1',
  n: 1,
  kind: 'approval',
  context: 'test',
  question: 'What are we?',
  options: [
    { key: 'learning', label: 'A learning community' },
    { key: 'steward', label: 'A steward community' },
    { key: 'guild', label: 'A guild' },
    { key: 'abstain', label: 'Abstain' },
  ],
};
const YN = {
  key: 'q2',
  n: 2,
  kind: 'yes_no',
  context: 'test',
  question: 'Two kinds of membership?',
  options: [
    { key: 'yes', label: 'Yes' },
    { key: 'no', label: 'No' },
    { key: 'abstain', label: 'Abstain' },
  ],
};
const DEF = {
  slug: 'approval-test',
  title: 'Approval test',
  pagePath: '/events/approval-test',
  opensAt: '2026-12-10T00:00:00.000Z',
  closesAt: '2026-12-13T00:00:00.000Z',
  voterBody: 'Anyone signed in.',
  approval: 'two_tier',
  rules: [],
  questions: [WHAT, YN],
};

test('definition: approval needs two or more options besides Abstain, and no "+" in option keys', () => {
  assert.deepEqual(checkDefinition(DEF), []);
  const thin = { ...WHAT, options: [WHAT.options[0], WHAT.options[3]] };
  assert.match(checkDefinition({ ...DEF, questions: [thin] }).join(), /at least two options/);
  const plus = { ...WHAT, options: [{ key: 'a+b', label: 'x' }, ...WHAT.options] };
  assert.match(checkDefinition({ ...DEF, questions: [plus] }).join(), /cannot contain/);
});

test('answers: a list or a joined string, stored in ballot order; Abstain only alone', () => {
  assert.equal(approvalAnswer(WHAT, ['guild', 'learning']), 'learning+guild');
  assert.equal(approvalAnswer(WHAT, 'guild+learning'), 'learning+guild');
  assert.equal(approvalAnswer(WHAT, ['abstain']), 'abstain');
  assert.equal(approvalAnswer(WHAT, ['abstain', 'guild']), null);
  assert.equal(approvalAnswer(WHAT, []), null);
  assert.equal(approvalAnswer(WHAT, ['guild', 'guild']), null);
  assert.equal(approvalAnswer(WHAT, ['tribe']), null);
  assert.deepEqual(parseVotes(DEF, { votes: { q1: ['steward', 'learning'], q2: 'yes' } }), {
    ok: true,
    votes: { q1: 'learning+steward', q2: 'yes' },
  });
  assert.equal(parseVotes(DEF, { votes: { q1: ['abstain', 'learning'] } }).ok, false);
  assert.equal(parseVotes(DEF, { votes: { q2: ['yes'] } }).ok, false, 'a list is only for approval questions');
  assert.deepEqual(storeVotes(DEF, { q1: 'learning+steward', q2: 'yes' }), { q1: ['learning', 'steward'], q2: 'yes' });
});

// 5 voters: 1 abstains; of the 4 others, learning 4/4 passes, steward 3/4 passes (75%), guild 2/4 stays open (50%).
const ROWS = [
  { user_id: 'a', question_key: 'q1', option_key: 'learning+steward+guild' },
  { user_id: 'b', question_key: 'q1', option_key: 'learning+steward' },
  { user_id: 'c', question_key: 'q1', option_key: 'learning+steward+guild' },
  { user_id: 'd', question_key: 'q1', option_key: 'learning' },
  { user_id: 'e', question_key: 'q1', option_key: 'abstain' },
];

test('tally: each option against the voters who did not abstain, under the two-tier rule', () => {
  const r = tallyBallot(DEF, ROWS);
  const q = r.questions[0];
  assert.equal(r.voters, 5);
  assert.equal(q.ballots, 5);
  assert.equal(q.abstain, 1);
  assert.deepEqual(q.options.map((o) => o.votes), [4, 3, 2, 1]);
  assert.equal(q.outcome.result, 'approval');
  assert.equal(q.outcome.answered, 4);
  assert.deepEqual(q.outcome.options.map((o) => [o.key, o.result]), [
    ['learning', 'passed'],
    ['steward', 'passed'],
    ['guild', 'open_for_review'],
  ]);
  assert.equal(
    outcomeText(q),
    'Passed: A learning community (4 of 4), A steward community (3 of 4). Kept open for review: A guild (2 of 4).',
  );
  assert.equal(outcomeTone(q), 'passed');
  assert.equal(adoptedText(q), null, 'an option kept open for review means nothing is settled yet');
  assert.equal(r.questions[1].outcome.result, 'no_votes');
});

test('plurality ballots: an option passes with more than half of the non-abstaining voters', () => {
  const r = tallyBallot({ ...DEF, approval: undefined }, ROWS);
  assert.deepEqual(r.questions[0].outcome.options.map((o) => o.result), ['passed', 'passed', 'not_passed']);
  const adopted = adoptedText(r.questions[0]);
  assert.equal(adopted.text, 'A learning community; A steward community');
});

test('a store count (Gov Hub reports a plurality winner) is re-read per option; quorum still applies', () => {
  const store = {
    slug: DEF.slug,
    voters: 5,
    questions: [
      {
        key: 'q1', n: 1, question: WHAT.question, kind: 'approval', ballots: 5, abstain: 1,
        options: [
          { key: 'learning', label: 'A learning community', votes: 4 },
          { key: 'steward', label: 'A steward community', votes: 3 },
          { key: 'guild', label: 'A guild', votes: 2 },
          { key: 'abstain', label: 'Abstain', votes: 1 },
        ],
        outcome: { result: 'winner', option: 'learning', label: 'A learning community' },
      },
    ],
  };
  const r = applyApproval(DEF, store);
  assert.equal(r.questions[0].outcome.result, 'approval');
  const low = applyApproval({ ...DEF, quorum: { votes: 19, votingBody: 76 } }, store);
  assert.equal(low.questions[0].outcome.result, 'below_quorum');
  assert.equal(low.questions[0].outcome.counted.result, 'approval');
  assert.match(outcomeText(low.questions[0]), /^Carried on to next week, below quorum \(count: Passed: A learning/);
  assert.equal(outcomeTone(low.questions[0]), 'open');
});

test('API: an approval vote is saved, read back and changed like any other', async () => {
  const votes = new Map();
  const deps = {
    readSession: async () => ({ userId: 'u-ada', username: 'ada', displayName: 'Ada' }),
    getDefinition: (slug) => (slug === DEF.slug ? DEF : null),
    getOverride: async () => null,
    myVotes: async () => Object.fromEntries(votes),
    saveVotes: async (_d, _u, v) => {
      for (const [k, o] of Object.entries(v)) votes.set(k, o);
      return { ok: true, savedAt: 'now' };
    },
    resultRows: async () => [],
    allowHit: () => true,
    now: () => new Date('2026-12-11T00:00:00Z'),
  };
  const post = (body) =>
    new Request('http://x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  let res = await handleBallotPost(post({ votes: { q1: ['guild', 'learning'] } }), DEF.slug, deps);
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).votes, { q1: 'learning+guild' });
  res = await handleBallotPost(post({ votes: { q1: ['abstain', 'guild'] } }), DEF.slug, deps);
  assert.equal(res.status, 400);
  res = await handleBallotPost(post({ votes: { q1: 'steward' } }), DEF.slug, deps);
  assert.deepEqual((await res.json()).votes, { q1: 'steward' });
  const get = await (await handleBallotGet(DEF.slug, deps)).json();
  assert.deepEqual(get.viewer.votes, { q1: 'steward' });
});
