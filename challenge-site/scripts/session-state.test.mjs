// Session phase state from the store (src/lib/sessions/session-state-core.ts): opening a review from the admin must
// give exactly the schedule, screening and ballot times that a literal OPENED_AT in code gave.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SESSION_2026_11_30 } from '../src/data/sessions/2026-11-30.ts';
import { BALLOT_2026_11_30 } from '../src/data/sessions/2026-11-30-ballot.ts';
import { SCREENING_2026_11_30 } from '../src/data/sessions/2026-11-30-screening.ts';
import draft from '../src/data/sessions/2026-11-30-draft.json' with { type: 'json' };
import { resolvedSession, sessionBallots, sessionScreenings } from '../src/data/sessions/registry.ts';
import { phaseRows, isDraftVisible } from '../src/lib/sessions/session-phases.ts';
import { applySessionState, autoOpeningAt, checkAction, resolveSession } from '../src/lib/sessions/session-state-core.ts';
import { setSessionStateSnapshot } from '../src/lib/sessions/session-state.ts';

const OPENED_AT = '2026-12-01T04:40:00.000Z';

/** The 30 Nov session as it was before the review opened: no draftVisibleAt, only "Preparing the draft". */
const unopened = {
  occurrence: { ...SESSION_2026_11_30, draftVisibleAt: undefined, phaseHistory: SESSION_2026_11_30.phaseHistory.slice(0, 1) },
  draftQuestions: draft.ballot.questions,
  ballot: { ...BALLOT_2026_11_30, opensAt: undefined, closesAt: undefined },
};

let n = 0;
const ev = (action, at, extra = {}) => ({
  id: `e${++n}`,
  slug: SESSION_2026_11_30.slug,
  action,
  at,
  by: 'Daveed Benjamin',
  note: null,
  createdAt: new Date(Date.parse('2026-12-01T04:00:00Z') + n * 1000).toISOString(),
  ...extra,
});

test('before the opening: no draft, no screening, no ballot', () => {
  const r = resolveSession({ ...unopened, draftQuestions: undefined }, []);
  assert.equal(r.occurrence.draftVisibleAt, undefined);
  assert.equal(r.screening, null);
  assert.equal(r.ballot, null);
  assert.equal(r.openedFrom, null);
  assert.equal(phaseRows(r.occurrence, new Date('2026-12-02T00:00:00Z')).current, 'Preparing the draft');
});

test('opening from the store gives the same schedule, screening and ballot as OPENED_AT in code', () => {
  const r = resolveSession(unopened, [ev('open_review', OPENED_AT)]);
  assert.equal(r.openedFrom, 'store');
  assert.equal(new Date(r.occurrence.draftVisibleAt).toISOString(), new Date(SESSION_2026_11_30.draftVisibleAt).toISOString());
  const norm = (h) => h.map((e) => ({ ...e, at: new Date(e.at).toISOString() }));
  assert.deepEqual(norm(r.occurrence.phaseHistory), norm(SESSION_2026_11_30.phaseHistory));
  assert.deepEqual(r.screening, SCREENING_2026_11_30);
  assert.equal(r.ballot.opensAt, BALLOT_2026_11_30.opensAt);
  assert.equal(r.ballot.closesAt, BALLOT_2026_11_30.closesAt);
  assert.equal(isDraftVisible(r.occurrence, new Date('2026-12-01T04:39:59Z')), false);
  assert.equal(isDraftVisible(r.occurrence, new Date(OPENED_AT)), true);
});

test('code wins: a session opened in code ignores a store opening', () => {
  const entry = { occurrence: SESSION_2026_11_30, screening: SCREENING_2026_11_30, ballot: BALLOT_2026_11_30 };
  const r = resolveSession(entry, [ev('open_review', '2026-12-05T00:00:00Z')]);
  assert.equal(r.openedFrom, 'code');
  assert.equal(r.occurrence.draftVisibleAt, SESSION_2026_11_30.draftVisibleAt);
  assert.equal(r.ballot, BALLOT_2026_11_30);
  const c = checkAction(entry, [], 'open_review', '2026-12-05T00:00:00Z', new Date('2026-12-04T00:00:00Z'));
  assert.equal(c.ok, false);
  assert.equal(c.code, 'set_in_code');
});

test('a scheduled opening can be moved or cancelled until it happens, never after', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const sched = [ev('open_review', '2026-12-01T04:00:00Z')];
  assert.equal(checkAction(unopened, sched, 'open_review', '2026-12-01T05:00:00Z', now).ok, true);
  assert.equal(checkAction(unopened, sched, 'cancel_review_open', now.toISOString(), now).ok, true);
  const moved = [...sched, ev('open_review', '2026-12-01T05:00:00Z')];
  assert.equal(resolveSession(unopened, moved).occurrence.draftVisibleAt, '2026-12-01T05:00:00Z');
  const cancelled = [...moved, ev('cancel_review_open', now.toISOString())];
  assert.equal(resolveSession(unopened, cancelled).occurrence.draftVisibleAt, undefined);
  const after = new Date('2026-12-01T05:00:01Z');
  assert.equal(checkAction(unopened, moved, 'open_review', after.toISOString(), after).code, 'already_open');
  assert.equal(checkAction(unopened, moved, 'cancel_review_open', after.toISOString(), after).code, 'already_open');
});

test('the opening can be backdated by at most 15 minutes', () => {
  const now = new Date('2026-12-01T04:55:00Z');
  const held = [ev('cancel_review_open', '2026-11-30T20:00:00Z')]; // automatic opening cancelled by the host
  assert.equal(checkAction(unopened, held, 'open_review', OPENED_AT, now).ok, true);
  assert.equal(checkAction(unopened, held, 'open_review', '2026-12-01T04:39:00Z', now).code, 'too_early');
});

test('decision and implementation entries follow the opening', () => {
  const now = new Date('2026-12-08T00:00:00Z');
  const held = [ev('cancel_review_open', '2026-11-30T20:00:00Z')];
  assert.equal(checkAction(unopened, held, 'decision', now.toISOString(), now).code, 'not_open');
  const opened = [...held, ev('open_review', OPENED_AT)];
  assert.equal(checkAction(unopened, opened, 'implementation', now.toISOString(), now).code, 'no_decision');
  const decided = [...opened, ev('decision', '2026-12-07T16:00:00Z', { note: 'Results published.' })];
  const occ = applySessionState(unopened.occurrence, decided);
  assert.equal(phaseRows(occ, now).current, 'Decision recorded');
  assert.equal(occ.phaseHistory.at(-1).note, 'Results published.');
  const done = applySessionState(unopened.occurrence, [...decided, ev('implementation', '2026-12-07T20:00:00Z')]);
  assert.equal(phaseRows(done, now).current, 'Implementation and follow-up');
});

test('registry: existing sessions keep their code times; the snapshot is applied', () => {
  setSessionStateSnapshot([ev('open_review', '2027-01-01T00:00:00Z')]);
  assert.equal(sessionBallots()[BALLOT_2026_11_30.slug], BALLOT_2026_11_30);
  assert.equal(sessionScreenings()[SCREENING_2026_11_30.slug], SCREENING_2026_11_30);
  assert.equal(resolvedSession(SESSION_2026_11_30.slug).openedFrom, 'code');
  setSessionStateSnapshot([]);
});

// Owner, 6 Dec 2026: a registered session's review opens by itself on the meeting day; 10 Dec: at 8 PM PT, so every phase is on the hour.
test('automatic opening: 8 PM PT on the meeting day, same schedule as a host opening then', () => {
  const r = resolveSession(unopened, []);
  assert.equal(r.openedFrom, 'auto');
  assert.equal(r.occurrence.draftVisibleAt, '2026-12-01T04:00:00Z');
  const host = resolveSession(unopened, [ev('open_review', '2026-12-01T04:00:00Z')]);
  assert.equal(r.ballot.opensAt, host.ballot.opensAt);
  assert.equal(r.ballot.closesAt, host.ballot.closesAt);
  assert.match(r.occurrence.phaseHistory.find((e) => e.phase === 'Community verification open').note, /Opened automatically/);
});

test('automatic opening handles daylight saving (PDT is UTC-7)', () => {
  assert.equal(autoOpeningAt('2026-06-01'), '2026-06-02T03:00:00Z');
  assert.equal(autoOpeningAt('2026-12-07'), '2026-12-08T04:00:00Z');
});

test('the host can move or cancel the automatic opening before it happens, never after', () => {
  const before = new Date('2026-12-01T00:00:00Z');
  assert.equal(checkAction(unopened, [], 'cancel_review_open', before.toISOString(), before).ok, true);
  const cancelled = [ev('cancel_review_open', before.toISOString())];
  const c = resolveSession(unopened, cancelled);
  assert.equal(c.occurrence.draftVisibleAt, undefined);
  assert.equal(c.openedFrom, null);
  const moved = resolveSession(unopened, [ev('open_review', '2026-12-01T06:00:00Z')]);
  assert.equal(moved.openedFrom, 'store');
  assert.equal(moved.occurrence.draftVisibleAt, '2026-12-01T06:00:00Z');
  const reopened = resolveSession(unopened, [...cancelled, ev('open_review', '2026-12-01T07:00:00Z')]);
  assert.equal(reopened.occurrence.draftVisibleAt, '2026-12-01T07:00:00Z');
  const after = new Date('2026-12-01T04:41:00Z');
  assert.equal(checkAction(unopened, [], 'cancel_review_open', after.toISOString(), after).code, 'already_open');
  assert.equal(checkAction(unopened, [], 'open_review', after.toISOString(), after).code, 'already_open');
});

test('no automatic opening without draft questions', () => {
  const bare = { occurrence: unopened.occurrence };
  const r = resolveSession(bare, []);
  assert.equal(r.occurrence.draftVisibleAt, undefined);
  assert.equal(r.openedFrom, null);
});
