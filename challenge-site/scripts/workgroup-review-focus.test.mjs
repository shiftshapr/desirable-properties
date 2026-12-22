// Review tab, "what needs me" first (owner, 22 Dec 2026): grouping per viewer and the plain-words lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changedNotice, groupOf, groupReview, joinNames, reviewHeadline, waitingFor, whatYouDid, yourCall,
} from '../src/lib/workgroup-review-focus.ts';

const item = (over = {}) => ({
  key: over.key || 'k', status: 'pending', patchMode: 'replace', proposedText: 'x', originalText: 'y', approvals: [],
  evals: { yes: 0, no: 0, mine: null, comments: [] }, canPromote: true, conflictSetId: over.key || 'k', conflictCount: 1,
  steering: null, sectionChange: null, openQuestions: 0, ...over,
});
const by = (userId, userName) => ({ userId, userName, note: null, createdAt: '2026-12-02T10:00:00Z' });
const editor = { decides: true, isSteering: false, steeringVotes: false, canSignoffTitles: false, isMember: true, govhubUserId: 'me', approvalsNeeded: 2, frozen: false };
const member = { ...editor, decides: false };
const frozen = { ...editor, isSteering: true, steeringVotes: true, frozen: true };
const votes = (state, ...v) => ({ state, votes: v.map(([voterName, decision, mine]) => ({ voterName, decision, mine: Boolean(mine) })) });

test('a co-editor sees what waits on them; decided, elsewhere and finished are apart', () => {
  assert.equal(groupOf(item(), editor), 'needs');
  assert.equal(groupOf(item({ approvals: [by('me', 'Me')] }), editor), 'acted');
  assert.equal(groupOf(item({ status: 'canopi_only', canPromote: false }), editor), 'elsewhere');
  for (const status of ['accepted', 'incorporated', 'declined', 'considered', 'withdrawn', 'orphaned']) {
    assert.equal(groupOf(item({ status }), editor), 'finished', status);
  }
  assert.equal(groupOf(item({ canPromote: false }), editor), 'needs'); // still theirs: move it or decline it
});

test('a question about a finished decision brings it back to the people who decide', () => {
  const asked = item({ status: 'accepted', openQuestions: 1 });
  assert.equal(groupOf(asked, editor), 'needs');
  assert.equal(groupOf(asked, member), 'finished');
  assert.match(yourCall(asked, editor), /questioned this decision/);
});

test('members: open until they weigh in; a title waits on a steering signer', () => {
  assert.equal(groupOf(item(), member), 'open');
  assert.equal(groupOf(item({ evals: { yes: 1, no: 0, mine: 'yes', comments: [] } }), member), 'acted');
  assert.equal(groupOf(item({ titleChange: true }), { ...member, canSignoffTitles: true }), 'needs');
});

test('after the freeze only a steering vote counts as decided', () => {
  const approvedBefore = item({ approvals: [by('me', 'Me')], steering: votes('none') });
  assert.equal(groupOf(approvedBefore, frozen), 'needs');
  const declined = item({ steering: votes('one', ['Me', 'decline', true]) });
  assert.equal(groupOf(declined, frozen), 'acted');
  assert.equal(whatYouDid(declined, frozen).text, 'You voted to decline');
  assert.equal(waitingFor(declined, frozen), 'a second steering member');
  assert.match(yourCall(item({ steering: votes('split', ['A', 'accept'], ['B', 'decline']) }), frozen), /settles it/);
});

test('order: questions, then one approval from done, same passage kept together', () => {
  const list = [
    item({ key: 'a' }), item({ key: 'b', conflictSetId: 's' }), item({ key: 'c' }),
    item({ key: 'd', conflictSetId: 's', approvals: [by('x', 'Laura')] }), item({ key: 'e', status: 'accepted', openQuestions: 2 }),
  ];
  assert.deepEqual(groupReview(list, editor).needs.map((i) => i.key), ['e', 'b', 'd', 'a', 'c']);
});

test('the lines say what an approval does and what is still missing', () => {
  assert.equal(yourCall(item({ approvals: [by('x', 'Laura')] }), editor), 'Laura already approved. Your approval puts it in the next draft.');
  assert.equal(yourCall(item(), editor), 'Nobody has approved it yet. After you, it needs 1 more approval.');
  assert.match(yourCall(item({ canPromote: false }), editor), /Approve with changes/);
  assert.match(yourCall(item({ conflictCount: 3 }), editor), /one of 3 proposals/);
  assert.equal(waitingFor(item({ approvals: [by('me', 'Me')] }), editor), '1 more approval');
  assert.equal(waitingFor(item(), member), 'the co-editors to decide');
  assert.equal(whatYouDid(item({ approvals: [by('me', 'Me')] }), editor).at, '2026-12-02T10:00:00Z');
  assert.equal(whatYouDid(item(), editor), null);
});

test('changed notice only when something changed', () => {
  assert.equal(changedNotice(item()), null);
  assert.equal(changedNotice(item({ sectionChange: { changedAfter: ['Laura'], missing: false } })), 'This section changed after Laura approved.');
  assert.match(changedNotice(item({ sectionChange: { changedAfter: ['Laura', 'Carol'], missing: true } })), /Laura and Carol approved can no longer/);
  assert.equal(joinNames(['A', 'B', 'C', 'A']), 'A, B and C');
  assert.equal(reviewHeadline(1, editor), '1 proposal needs you');
  assert.equal(reviewHeadline(0, editor), 'You’re all caught up here');
});

test('on a frozen chapter, people who do not decide are told that steering does', () => {
  const visitor = { ...member, isMember: false, frozen: true };
  assert.equal(reviewHeadline(0, visitor), 'The steering committee decides these proposals');
  assert.equal(waitingFor(item(), visitor), 'the steering committee to decide');
  assert.equal(reviewHeadline(0, { ...visitor, frozen: false }), 'The co-editors decide these proposals');
});
