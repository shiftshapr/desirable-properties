// Passed ballot questions change the process settings (owner, 7 Dec 2026: "if ever a quorum change comes in, and the
// vote passes it knows to change the quorum"). The settings file is the one store; ballots that are under way keep the
// values they started with; outcomes that decide nothing change nothing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SESSION_BALLOTS } from '@/data/sessions/ballots';
import { applyApproval } from '@/lib/ballots/ballot-core';
import { RULE_TOPICS } from '@/lib/sessions/series-rules-core';
import { ballotRules, PROCESS_SETTINGS, setting } from '@/lib/process-settings';
import { reviewTimes } from '@/lib/sessions/review-schedule';
import { REVIEW_WINDOW_HOURS, SCREENING_HOURS, VOTING_PERIOD_HOURS } from '@/lib/sessions/session-rules';
import {
  applyBallot,
  canApply,
  checkGoverns,
  governsText,
  quorumVotes,
  unlinkedSettingQuestions,
  valueAt,
} from '@/lib/process-settings-core';

const snap = (date) => JSON.parse(readFileSync(new URL(`../src/data/sessions/${date}-results.json`, import.meta.url), 'utf8')).results;
const clone = (x) => JSON.parse(JSON.stringify(x));
/** The settings doc as it was before any ballot: host rules only. */
function bootstrap() {
  const doc = clone(PROCESS_SETTINGS);
  for (const rec of Object.values(doc.settings)) rec.history = rec.history.filter((h) => !h.ballot);
  if (!doc.settings.votingPeriodHours.history.length) doc.settings.votingPeriodHours.history = [{ value: 48, from: '2026-11-01T00:00:00Z', source: 'host' }];
  if (!doc.settings.councilSeats.history.length) doc.settings.councilSeats.history = [{ value: 5, from: '2026-11-01T00:00:00Z', source: 'host' }];
  return doc;
}
const B16 = SESSION_BALLOTS['meta-governance-2026-11-16'];
const B23 = SESSION_BALLOTS['listening-2026-11-23'];
const B30 = SESSION_BALLOTS['listening-2026-11-30'];

test('the code reads today’s values from the settings file (no behaviour change)', () => {
  assert.equal(REVIEW_WINDOW_HOURS, 48);
  assert.equal(VOTING_PERIOD_HOURS, 72);
  assert.equal(SCREENING_HOURS, 24);
  assert.deepEqual(setting('quorum'), { kind: 'share', share: 0.25 });
  assert.deepEqual(setting('approvalRule'), { rule: 'two_tier', passPercent: 60, openPercent: 50 });
  assert.equal(setting('councilSeats'), 7);
  assert.equal(B30.quorum.votes, 19); // 25% of 76, now computed from the settings, as before
});

test('a value applies from its time on; earlier sessions keep theirs', () => {
  assert.equal(setting('reviewWindowHours', '2026-11-17T00:00:00Z'), 24);
  assert.equal(setting('reviewWindowHours', '2026-11-24T00:00:00Z'), 48);
  assert.deepEqual(setting('quorum', B23.opensAt), { kind: 'none' });
  assert.deepEqual(setting('quorum', B30.opensAt), { kind: 'share', share: 0.25 });
  const t = reviewTimes('2026-11-30T04:40:00Z');
  assert.equal(t.reviewCloses, '2026-12-02T04:40:00Z');
  assert.equal(t.votingCloses, '2026-12-06T04:40:00Z');
});

test('replaying the 16 and 23 Nov ballots from scratch produces today’s file', () => {
  let doc = bootstrap();
  const r16 = applyBallot(doc, B16, applyApproval(B16, snap('2026-11-16')), '2026-11-23T00:00:00Z');
  doc = r16.doc;
  const r23 = applyBallot(doc, B23, applyApproval(B23, snap('2026-11-23')), '2026-11-30T15:45:00Z');
  doc = r23.doc;
  const changed = (r) => Object.fromEntries(r.changes.map((c) => [c.setting, c.after]));
  // 16 Nov: 48-hour review, 72-hour vote, two tiers, 7 seats; the quorum question tied, so it decided nothing.
  assert.deepEqual(changed(r16), {
    reviewWindowHours: 48,
    votingPeriodHours: 72,
    approvalRule: { rule: 'two_tier', passPercent: 60, openPercent: 50 },
    councilSeats: 7,
  });
  assert.deepEqual(changed(r23), { quorum: { kind: 'share', share: 0.25 } });
  for (const id of Object.keys(PROCESS_SETTINGS.settings)) assert.deepEqual(valueAt(doc, id, '2099-01-01T00:00:00Z'), setting(id), id);
});

test('applying is idempotent', () => {
  const again = applyBallot(PROCESS_SETTINGS, B23, applyApproval(B23, snap('2026-11-23')), '2026-12-07T00:00:00Z');
  assert.equal(again.changes.length, 0);
  assert.deepEqual(again.doc, PROCESS_SETTINGS);
});

/** A future ballot: a quorum question and a yes/no that sets the voting period. */
const FUTURE = {
  slug: 'listening-2027-01-04',
  questions: [
    {
      key: 'q1', n: 1, kind: 'choice', context: '', question: 'What quorum should apply?',
      options: [{ key: 'a', label: '20%' }, { key: 'b', label: '75% of the active voting body' }, { key: 'abstain', label: 'Abstain' }],
      governs: { setting: 'quorum', options: { a: { kind: 'share', share: 0.2 }, b: { kind: 'share', share: 0.75, of: 'active_voting_body' } } },
    },
    {
      key: 'q2', n: 2, kind: 'yes_no', context: '', question: 'Should the voting period be 96 hours?',
      options: [{ key: 'yes', label: 'Yes' }, { key: 'no', label: 'No' }, { key: 'abstain', label: 'Abstain' }],
      governs: { setting: 'votingPeriodHours', ifPassed: 96 },
    },
  ],
};
const res = (o1, o2) => ({
  slug: FUTURE.slug,
  voters: 30,
  questions: [
    { key: 'q1', n: 1, kind: 'choice', question: '', ballots: 30, abstain: 0, options: [], outcome: o1 },
    { key: 'q2', n: 2, kind: 'yes_no', question: '', ballots: 30, abstain: 0, options: [], outcome: o2 },
  ],
});
const AT = '2027-01-08T05:00:00Z';

test('a passed quorum change changes the quorum, from the publish time on', () => {
  const { doc, changes } = applyBallot(PROCESS_SETTINGS, FUTURE, res({ result: 'winner', option: 'a', label: '20%' }, { result: 'passed', yes: 20, no: 5 }), AT);
  assert.deepEqual(changes.map((c) => [c.setting, c.after, Boolean(c.needsBuild)]), [
    ['quorum', { kind: 'share', share: 0.2 }, false],
    ['votingPeriodHours', 96, false],
  ]);
  assert.deepEqual(valueAt(doc, 'quorum', '2027-01-09T00:00:00Z'), { kind: 'share', share: 0.2 });
  assert.deepEqual(valueAt(doc, 'quorum', '2027-01-07T00:00:00Z'), { kind: 'share', share: 0.25 }); // ballots under way keep theirs
  assert.equal(quorumVotes(valueAt(doc, 'quorum', '2027-01-09T00:00:00Z'), 80), 16);
  assert.equal(doc.settings.quorum.history.at(-1).ballot, FUTURE.slug);
});

test('ties, open for review, below quorum and not passed (without ifNotPassed) change nothing', () => {
  for (const [o1, o2] of [
    [{ result: 'tie', options: ['a', 'b'], labels: [] }, { result: 'open_for_review', yes: 11, no: 9 }],
    [{ result: 'below_quorum', counted: { result: 'winner', option: 'a', label: '20%' } }, { result: 'not_passed', yes: 2, no: 9 }],
    [{ result: 'no_votes' }, { result: 'below_quorum', counted: { result: 'passed', yes: 9, no: 1 } }],
  ]) {
    const { doc, changes } = applyBallot(PROCESS_SETTINGS, FUTURE, res(o1, o2), AT);
    assert.equal(changes.length, 0);
    assert.deepEqual(doc, PROCESS_SETTINGS);
  }
});

test('an answer the code cannot run yet is reported, not applied', () => {
  const { doc, changes } = applyBallot(PROCESS_SETTINGS, FUTURE, res({ result: 'winner', option: 'b', label: '' }, { result: 'not_passed', yes: 1, no: 9 }), AT);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].needsBuild, true);
  assert.deepEqual(doc, PROCESS_SETTINGS);
  assert.equal(canApply('approvalRule', { rule: 'consent' }), false);
  assert.equal(canApply('approvalRule', { rule: 'two_tier', passPercent: 67, openPercent: 67 }), true);
});

test('a new ballot freezes the rules in force when it opens', () => {
  const r = ballotRules('2026-12-11T04:40:00.000Z', 80);
  assert.equal(r.closesAt, '2026-12-14T04:40:00.000Z');
  assert.equal(r.approval, 'two_tier');
  assert.deepEqual(r.twoTier, { passPercent: 60, openPercent: 50 });
  assert.deepEqual(r.quorum, { votes: 20, votingBody: 80 });
  // Before the 23 Nov ballot set one there was no quorum.
  assert.equal(ballotRules('2026-11-26T04:00:00.000Z', 76).quorum, undefined);
});

test('every ballot link is valid, nothing that mentions a setting is unlinked, and /rules lists every link', () => {
  const defs = Object.values(SESSION_BALLOTS);
  assert.deepEqual(checkGoverns(PROCESS_SETTINGS, defs), []);
  for (const d of defs) assert.deepEqual(unlinkedSettingQuestions(d), [], d.slug);
  const onRules = new Set(RULE_TOPICS.flatMap((t) => t.sources.map((s) => `${s.slug}#${s.key}`)));
  for (const d of defs) for (const q of d.questions) if (q.governs) assert.ok(onRules.has(`${d.slug}#${q.key}`), `${d.slug} ${q.key} missing from RULE_TOPICS`);
  assert.deepEqual(checkGoverns(PROCESS_SETTINGS, [FUTURE]), []);
  assert.match(checkGoverns(PROCESS_SETTINGS, [{ slug: 'x', questions: [{ ...FUTURE.questions[0], governs: { setting: 'quorum', options: { z: { kind: 'none' } } } }] }])[0], /not an option key/);
  assert.deepEqual(unlinkedSettingQuestions({ slug: 'x', questions: [{ ...FUTURE.questions[0], governs: undefined }] }), [{ key: 'q1', setting: 'quorum' }]);
});

test('the ballot says what passing changes', () => {
  assert.match(governsText(FUTURE.questions[1], PROCESS_SETTINGS), /if it passes, the voting period becomes 96 hours/);
  assert.match(governsText(FUTURE.questions[0], PROCESS_SETTINGS), /needs building first/);
  assert.equal(governsText({ kind: 'yes_no', options: [] }, PROCESS_SETTINGS), null);
});

// Owner, 9 Dec 2026: "Next time I'd like everything to be at the hour 8p." 14 Dec: "we will not adjust even if things
// start a couple hours late". Sessions that open from 10 Dec count from the 8 PM Pacific nearest the opening.
test('phase clock: every close on the hour at 8 PM Pacific from 10 Dec, earlier sessions unchanged', () => {
  assert.equal(reviewTimes('2026-12-08T04:40:00.000Z').reviewCloses, '2026-12-10T04:40:00Z', '7 Dec session keeps 8:40 PM');
  // Opened Mon 14 Dec 8:40 PM PT, or 10:05 PM PT -> still counts from Mon 8 PM PT; Mon 3:10 PM PT -> Mon 8 PM PT.
  const late = reviewTimes('2026-12-15T04:40:00Z');
  assert.deepEqual(late, { opens: '2026-12-15T04:40:00Z', reviewCloses: '2026-12-17T04:00:00Z', screeningCloses: '2026-12-18T04:00:00Z', votingCloses: '2026-12-21T04:00:00Z' });
  assert.equal(reviewTimes('2026-12-15T06:05:00Z').reviewCloses, '2026-12-17T04:00:00Z', 'two hours late: no shift');
  const early = reviewTimes('2026-12-14T23:10:00Z');
  assert.deepEqual(early, { opens: '2026-12-14T23:10:00Z', reviewCloses: '2026-12-17T04:00:00Z', screeningCloses: '2026-12-18T04:00:00Z', votingCloses: '2026-12-21T04:00:00Z' });
  // Exactly 8 PM PT starts the clock at once; summer time (PDT) still lands on 8 PM local.
  assert.equal(reviewTimes('2026-12-15T04:00:00Z').reviewCloses, '2026-12-17T04:00:00Z');
  assert.equal(reviewTimes('2027-06-07T20:00:00Z').reviewCloses, '2027-06-10T03:00:00Z');
  for (const t of [late, early]) for (const k of ['reviewCloses', 'screeningCloses', 'votingCloses']) {
    const d = new Date(t[k]);
    assert.equal(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' }).format(d), '8:00 PM', k);
  }
  assert.ok(canApply('phaseClock', { kind: 'daily', time: '20:00', timeZone: 'America/Los_Angeles' }));
  assert.ok(!canApply('phaseClock', { kind: 'daily', time: '8pm', timeZone: 'America/Los_Angeles' }));
});
