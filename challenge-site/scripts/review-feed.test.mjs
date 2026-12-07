// Review feed for the review-open email job (src/lib/sessions/review-feed.ts): store-aware state and times from
// reviewTimes, and no questions before the review has an opening time.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SESSION_2026_11_30 } from '../src/data/sessions/2026-11-30.ts';
import { BALLOT_2026_11_30 } from '../src/data/sessions/2026-11-30-ballot.ts';
import draft from '../src/data/sessions/2026-11-30-draft.json' with { type: 'json' };
import { resolveSession } from '../src/lib/sessions/session-state-core.ts';
import { reviewFeed } from '../src/lib/sessions/review-feed.ts';

const OPENED_AT = '2026-12-01T04:40:00.000Z';
const unopened = {
  occurrence: { ...SESSION_2026_11_30, draftVisibleAt: undefined, phaseHistory: SESSION_2026_11_30.phaseHistory.slice(0, 1) },
  draftQuestions: draft.ballot.questions,
  ballot: { ...BALLOT_2026_11_30, opensAt: undefined, closesAt: undefined },
};
const openEvent = {
  id: 'e1', slug: SESSION_2026_11_30.slug, action: 'open_review', at: OPENED_AT, by: 'Daveed Benjamin', note: null,
  createdAt: '2026-12-01T04:39:00.000Z',
};

test('not opened (automatic opening cancelled by the host): no times, no questions', () => {
  const hold = { ...openEvent, id: 'e0', action: 'cancel_review_open', at: '2026-11-30T20:00:00Z', createdAt: '2026-11-30T20:00:00.000Z' };
  const [item] = reviewFeed([resolveSession(unopened, [hold])], new Date('2026-12-01T00:00:00Z'));
  assert.equal(item.state, 'not_opened');
  assert.equal(item.times, null);
  assert.deepEqual(item.questions, []);
});

test('opened from the store: open, times from the opening, questions from the draft', () => {
  const r = resolveSession(unopened, [openEvent]);
  const [item] = reviewFeed([r], new Date('2026-12-01T05:00:00Z'));
  assert.equal(item.state, 'open');
  assert.equal(item.openedFrom, 'store');
  assert.equal(Date.parse(item.times.opens), Date.parse(OPENED_AT));
  assert.equal(item.times.reviewCloses, '2026-12-03T04:40:00Z');
  assert.equal(item.times.screeningCloses, '2026-12-04T04:40:00Z');
  assert.equal(item.times.votingCloses, '2026-12-07T04:40:00Z');
  assert.equal(item.questions.length, draft.ballot.questions.length);
  assert.equal(item.questions[0].question, draft.ballot.questions[0].question);
});

test('scheduled before the opening, closed after the review window', () => {
  const r = resolveSession(unopened, [openEvent]);
  assert.equal(reviewFeed([r], new Date('2026-12-01T04:00:00Z'))[0].state, 'scheduled');
  assert.equal(reviewFeed([r], new Date('2026-12-03T05:00:00Z'))[0].state, 'closed');
});

test('opened in code (30 Nov as shipped) matches the store opening', () => {
  const [item] = reviewFeed([resolveSession({ occurrence: SESSION_2026_11_30, draftQuestions: draft.ballot.questions, ballot: BALLOT_2026_11_30 }, [])], new Date('2026-12-01T05:00:00Z'));
  assert.equal(item.openedFrom, 'code');
  assert.equal(item.times.reviewCloses, '2026-12-03T04:40:00Z');
});

test('automatic opening: scheduled before 8:40 PM PT on the meeting day, open after, with the draft questions', () => {
  const before = reviewFeed([resolveSession(unopened, [])], new Date('2026-12-01T00:00:00Z'))[0];
  assert.equal(before.state, 'scheduled');
  assert.equal(before.openedFrom, 'auto');
  const after = reviewFeed([resolveSession(unopened, [])], new Date('2026-12-01T05:00:00Z'))[0];
  assert.equal(after.state, 'open');
  assert.equal(after.times.opens, '2026-12-01T04:40:00Z');
  assert.equal(after.questions.length, draft.ballot.questions.length);
});
