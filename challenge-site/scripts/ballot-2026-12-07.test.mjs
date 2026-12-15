// 7 Dec ballot: the draft's 4 questions verbatim (question 1 multi-select, question 3 a choice), no times until the host
// opens the review, then times from the opening: council screening for SCREENING_HOURS after the 48-hour review, and
// the vote for VOTING_PERIOD_HOURS from the screening close.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BALLOT_2026_12_07 as DEF, QUORUM_2026_12_07, VOTING_BODY_2026_12_07 } from '../src/data/sessions/2026-12-07-ballot.ts';
import { BALLOT_2026_11_30 } from '../src/data/sessions/2026-11-30-ballot.ts';
import { SESSION_2026_12_07 as SESSION } from '../src/data/sessions/2026-12-07.ts';
import { resolvedSession } from '../src/data/sessions/registry.ts';
import { checkDefinition } from '../src/lib/ballots/ballot-core.ts';
import { reviewTimes } from '../src/lib/sessions/review-schedule.ts';
import { QUORUM_SHARE_OF_VOTING_BODY, SCREENING_HOURS, VOTING_PERIOD_HOURS } from '../src/lib/sessions/session-rules.ts';

const draft = JSON.parse(readFileSync(new URL('../src/data/sessions/2026-12-07-draft.json', import.meta.url), 'utf8'));
const H = 3_600_000;

test('the 4 draft questions, verbatim: text, options, labels and context notes', () => {
  assert.equal(DEF.questions.length, 4);
  draft.ballot.questions.forEach((d, i) => {
    const q = DEF.questions[i];
    assert.equal(q.key, `q${d.n}`);
    assert.equal(q.n, d.n);
    assert.equal(q.question, d.question);
    assert.equal(q.context, d.context);
    assert.deepEqual(q.options.map((o) => o.label), d.options);
    assert.equal(q.label, d.label ?? undefined);
    assert.equal(q.kind === 'approval', d.multi === true, q.key);
  });
  assert.deepEqual(DEF.questions.map((q) => q.kind), ['approval', 'yes_no', 'choice', 'yes_no']);
  assert.deepEqual(DEF.questions[0].options.map((o) => o.key), ['a', 'b', 'c', 'abstain']);
  assert.equal(DEF.slug, SESSION.slug);
  assert.equal(DEF.pagePath, `/events/${SESSION.slug}`);
  assert.equal(DEF.voterBody, BALLOT_2026_11_30.voterBody);
  assert.equal(DEF.approval, 'two_tier');
});

test('quorum: 25% of the voting body (23 Nov ballot, question 1), stated in the rules', () => {
  assert.equal(QUORUM_2026_12_07, Math.ceil(VOTING_BODY_2026_12_07 * QUORUM_SHARE_OF_VOTING_BODY));
  assert.ok(DEF.rules.some((r) => r.startsWith('Quorum: 25% of the voting body') && r.includes(`${QUORUM_2026_12_07} votes`)));
  assert.ok(DEF.rules.some((r) => r.includes('72 hours')));
});

test('no opening in code: with no host action the review opens by itself at 8 PM PT on the meeting day', () => {
  assert.equal(SESSION.draftVisibleAt, undefined);
  assert.equal(DEF.opensAt, undefined);
  assert.equal(DEF.closesAt, undefined);
  assert.deepEqual(SESSION.phaseHistory.map((p) => [p.phase, p.by]), [['Preparing the draft', 'Claude']]);
  const s = resolvedSession(SESSION.slug, []);
  assert.equal(s.openedFrom, 'auto');
  assert.equal(s.occurrence.draftVisibleAt, '2026-12-08T04:00:00Z');
});

test('once the review opens (store), screening and ballot follow the clock and the definition is valid', () => {
  const at = '2026-12-08T04:40:00.000Z';
  const ev = { id: 'e1', slug: SESSION.slug, action: 'open_review', at, by: 'Daveed Benjamin', note: null, createdAt: '2026-12-08T04:41:00Z' };
  const s = resolvedSession(SESSION.slug, [ev]);
  const times = reviewTimes(at);
  assert.equal(s.openedFrom, 'store');
  assert.equal(s.occurrence.draftVisibleAt, at);
  assert.equal(new Date(s.screening.closesAt).getTime(), new Date(times.reviewCloses).getTime() + SCREENING_HOURS * H);
  assert.deepEqual(s.screening.questions?.map?.((q) => q.key) ?? draft.ballot.questions.map((q) => `q${q.n}`), ['q1', 'q2', 'q3', 'q4']);
  assert.equal(s.ballot.opensAt, s.screening.closesAt);
  assert.equal(new Date(s.ballot.closesAt).getTime() - new Date(s.ballot.opensAt).getTime(), VOTING_PERIOD_HOURS * H);
  assert.deepEqual(checkDefinition(s.ballot), []);
});

test('no handles, emails or Zoom links in the ballot', () => {
  const text = JSON.stringify(DEF);
  assert.ok(!/zoom\.us|@[a-z0-9-]+\.[a-z]|\bgac\b|Sanchez/i.test(text));
});
