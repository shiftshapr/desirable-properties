// Seconds during community verification (src/lib/sessions/seconding-core.ts): a proposal nobody seconded in the
// meeting goes to screening and the ballot only if another participant seconds it on the page before the review closes.
// Test case: 14 Dec 2026. Question 1 (orientation) was seconded in the room (01:06:51 "Anyone second that?",
// 01:06:54 "Absolutely"); questions 2 and 3 had spoken support only and wait for a second.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SESSION_2026_12_14 } from '../src/data/sessions/2026-12-14.ts';
import { BALLOT_2026_12_14 } from '../src/data/sessions/2026-12-14-ballot.ts';
import draft from '../src/data/sessions/2026-12-14-draft.json' with { type: 'json' };
import { countedSeconds, keysOnBallot, secondingView, splitBySecond } from '../src/lib/sessions/seconding-core.ts';
import { publicName } from '../src/lib/public-name.ts';
import { resolveSession } from '../src/lib/sessions/session-state-core.ts';
import { reviewTimes } from '../src/lib/sessions/review-schedule.ts';

const OPEN = '2026-12-15T04:00:00.000Z';
const W = { opensAt: OPEN, closesAt: reviewTimes(OPEN).reviewCloses };
const qs = draft.ballot.questions;
const at = (h) => new Date(Date.parse(OPEN) + h * 3600_000).toISOString();
let id = 0;
const row = (questionKey, name, createdAt, extra = {}) => ({ id: `s${++id}`, questionKey, userId: `u-${name}`, name, createdAt, endedAt: null, ...extra });

const entry = { occurrence: SESSION_2026_12_14, draftQuestions: qs, ballot: BALLOT_2026_12_14 };
const opening = [{ id: 'e1', slug: SESSION_2026_12_14.slug, action: 'open_review', at: OPEN, by: 'Daveed Benjamin', note: null, createdAt: OPEN }];
const keys = (r) => r.ballot.questions.map((q) => q.key);
const after = new Date(Date.parse(W.closesAt) + 1000);

test('14 Dec draft: q1 was seconded in the meeting, q2 and q3 wait for a second', () => {
  assert.deepEqual(qs.filter((q) => q.needsSecond).map((q) => [q.n, q.proposer]), [[2, 'LaRahna Hughes'], [3, 'Stefan Berres']]);
  assert.ok(draft.decisions[0].raisedBy.includes('Anyone second that?'));
});

test('no seconds: only the question seconded in the meeting reaches screening and the ballot', () => {
  const r = resolveSession(entry, opening, [], after);
  assert.deepEqual(r.screening.questions.map((q) => q.key), ['q1']);
  assert.deepEqual(keys(r), ['q1']);
});

test('a second during the review puts the question on screening and the ballot, keys unchanged', () => {
  const r = resolveSession(entry, opening, [row('q3', 'Phahsa', at(2))], after);
  assert.deepEqual(r.screening.questions.map((q) => q.key), ['q1', 'q3']);
  assert.deepEqual(keys(r), ['q1', 'q3']);
  assert.equal(r.ballot.questions[1].question, BALLOT_2026_12_14.questions[2].question);
});

test('seconds that do not count: the proposer, after the close, withdrawn before the close, before the opening', () => {
  const rows = [
    row('q2', 'LaRahna Hughes', at(1)),
    row('q2', 'Renad Baomar', W.closesAt),
    row('q3', 'Phahsa', at(1), { endedAt: at(3) }),
    row('q3', 'Joel Okomoli', at(-1)),
  ];
  assert.deepEqual([...keysOnBallot(qs, rows, W, after)], ['q1']);
});

test('a withdrawal after the close does not undo a second; one second per person', () => {
  const rows = [row('q2', 'Renad Baomar', at(1), { endedAt: new Date(after.getTime() + 60_000).toISOString() }), row('q2', 'Renad Baomar', at(2))];
  const s = countedSeconds(qs, rows, W, after);
  assert.equal(s.q2.length, 1);
  assert.deepEqual([...keysOnBallot(qs, rows, W, after)], ['q1', 'q2']);
});

test('a second made before the review opened does not count (the session opens on its own at 8 PM PT)', () => {
  const r = resolveSession({ ...entry }, [], [row('q2', 'Renad Baomar', at(-1))], after);
  assert.equal(r.occurrence.draftVisibleAt && new Date(r.occurrence.draftVisibleAt).toISOString(), OPEN);
  assert.deepEqual(keys(r), ['q1']);
});

test('view: names, the viewer\'s own second, the proposer cannot second their own', () => {
  const rows = [row('q2', 'Lord M.E.G.A Zion', at(1))];
  const v = secondingView('listening-2026-12-14', qs, rows, W, { userId: 'u-LaRahna Hughes', name: 'LaRahna Hughes' }, new Date(at(2)));
  assert.equal(v.state, 'open');
  assert.deepEqual(v.questions.map((q) => q.key), ['q2', 'q3']);
  assert.deepEqual(v.questions[0].seconders.map((s) => s.name), ['Lord M.E.G.A Zion']);
  assert.equal(v.questions[0].ownProposal, true);
  assert.equal(v.questions[1].ownProposal, false);
  const z = secondingView('listening-2026-12-14', qs, rows, W, { userId: 'u-Lord M.E.G.A Zion', name: 'Lord M.E.G.A Zion' }, new Date(at(2)));
  assert.equal(z.questions[0].mine, true);
  assert.equal(secondingView('x', qs, rows, W, null, after).state, 'closed');
});

test('sessions without waiting questions resolve as before', () => {
  const plain = { ...entry, draftQuestions: qs.map(({ needsSecond, proposer, ...q }) => q) };
  const r = resolveSession(plain, opening, undefined, after);
  assert.deepEqual(keys(r), ['q1', 'q2', 'q3']);
});

test('a seconded question leaves the waiting list and keeps who seconded it and when (21 Dec, question 2)', () => {
  const now = new Date(at(2));
  const none = splitBySecond(secondingView('x', qs, [], W, null, now));
  assert.deepEqual([none.waiting.map((q) => q.key), none.seconded], [['q2', 'q3'], []]);
  const v = secondingView('x', qs, [row('q2', 'Leandra Preston', at(1))], W, null, now);
  const s = splitBySecond(v);
  assert.deepEqual(s.waiting.map((q) => q.key), ['q3']);
  assert.deepEqual(s.seconded.map((q) => [q.key, q.seconders]), [['q2', [{ name: 'Leandra Preston', at: at(1) }]]]);
});

test('a phone number or an automatic account name is never shown as a name', () => {
  const shown = (n) => publicName([n]);
  for (const n of ['+1-2125550123', '(212) 555-0123', 'user3', 'User_12', 'user', 'wallet_0xab12', '0xAb12cd', 'a@b.org', ' ', null])
    assert.equal(shown(n), 'Participant', String(n));
  for (const n of ['Leandra Preston', 'Agent 007', '1984', 'Userland', 'Wallet Smith']) assert.equal(shown(n), n);
  assert.equal(publicName(['user3', 'phahsa']), 'phahsa');
  const v = secondingView('x', qs, [row('q2', 'user3', at(1))], W, null, new Date(at(2)));
  assert.equal(v.questions[0].seconders[0].name, 'Participant');
});
