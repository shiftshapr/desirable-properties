// Current rules of the series, from the published ballot results: what the 16 and 23 Nov ballots decided must show as
// decided (owner, 3 Dec 2026: "Why does it still say quorum is not decided. We voted on it."), a later ballot replaces
// an earlier one, ties decide nothing, and an adopted question that no topic lists still appears.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { seriesRules } from '../src/lib/sessions/series-rules-core.ts';

const snap = (date) => JSON.parse(readFileSync(new URL(`../src/data/sessions/${date}-results.json`, import.meta.url), 'utf8')).results;
const entry = (date, results) => ({
  slug: results?.slug ?? `listening-${date}`,
  title: 'Ballot',
  meetingTitle: `Meeting ${date}`,
  date,
  pagePath: `/events/listening-${date}`,
  status: results ? 'published' : 'open',
  opensAt: '',
  closesAt: '',
  publishedAt: null,
  unavailable: false,
  results,
  heldBack: [],
  decided: [],
  source: results ? 'snapshot' : null,
});
const HISTORY = [entry('2026-11-23', snap('2026-11-23')), entry('2026-11-16', snap('2026-11-16')), entry('2026-11-30', null)];
const topic = (r, id) => r.topics.find((t) => t.topic.id === id);

test('quorum is decided by the 23 Nov ballot; the 16 Nov tie decides nothing', () => {
  const q = topic(seriesRules(HISTORY), 'quorum');
  assert.equal(q.status, 'decided');
  assert.deepEqual(q.rules.map((r) => [r.slug, r.text]), [['listening-2026-11-23', '25% of the voting body']]);
  assert.match(q.rules[0].outcome, /4 of 6/);
});

test('every topic the ballots answered is no longer unresolved', () => {
  const r = seriesRules(HISTORY);
  assert.equal(topic(r, 'thresholds').status, 'decided');
  assert.match(topic(r, 'thresholds').rules[0].text, /60% or more passes/);
  assert.equal(topic(r, 'transcripts').status, 'decided');
  assert.equal(topic(r, 'council').status, 'partly');
  assert.equal(topic(r, 'council').rules.length, 5);
  assert.equal(topic(r, 'scope').status, 'partly');
  for (const id of ['who-can-vote', 'attend', 'verification-changes', 'live-processing']) assert.equal(topic(r, id).status, 'open', id);
});

test('with no published ballot, every governance topic is open', () => {
  const r = seriesRules([entry('2026-11-30', null)]);
  for (const t of r.topics) assert.equal(t.status, 'open', t.topic.id);
  assert.equal(r.ballots.length, 0);
});

test('a new ballot\'s adopted questions appear before any topic lists them', () => {
  const later = structuredClone(snap('2026-11-23'));
  later.slug = 'listening-2026-11-30';
  const r = seriesRules([...HISTORY.slice(0, 2), { ...entry('2026-11-30', later), slug: 'listening-2026-11-30' }]);
  // Not mapped: the 30 Nov questions land in "other", none lost.
  assert.equal(r.other.filter((o) => o.slug === 'listening-2026-11-30').length, 9);
  assert.equal(r.ballots[0].slug, 'listening-2026-11-30');
});

test('below quorum and kept open for review decide nothing', () => {
  const s = structuredClone(snap('2026-11-23'));
  s.questions[0].outcome = { result: 'below_quorum', counted: s.questions[0].outcome };
  s.questions[7].outcome = { result: 'open_for_review', yes: 3, no: 2 };
  const r = seriesRules([entry('2026-11-23', s)]);
  assert.equal(topic(r, 'quorum').status, 'open');
  assert.equal(topic(r, 'transcripts').status, 'open');
});

test('a later ballot replaces an earlier one on the same part', () => {
  const s16 = structuredClone(snap('2026-11-16'));
  s16.questions[4].outcome = { result: 'winner', option: 'a', label: 'No quorum' };
  const r = seriesRules([entry('2026-11-23', snap('2026-11-23')), entry('2026-11-16', s16)]);
  const q = topic(r, 'quorum');
  assert.deepEqual(q.rules.map((x) => [x.date, x.text, Boolean(x.superseded)]), [
    ['2026-11-16', 'No quorum', true],
    ['2026-11-23', '25% of the voting body', false],
  ]);
});
