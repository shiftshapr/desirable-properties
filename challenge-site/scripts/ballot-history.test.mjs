// Ballot history page (/ballots): src/lib/ballots/ballot-history-core.ts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { historyEntry, historyTotals, optionPercent, outcomeTone, sortHistory } from '../src/lib/ballots/ballot-history-core.ts';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const snap16 = read('src/data/sessions/2026-11-16-results.json');
const snap23 = read('src/data/sessions/2026-11-23-results.json');

const base = (over = {}) => ({
  slug: 's',
  title: 'Ballot',
  meetingTitle: 'Meeting',
  date: '2026-11-23',
  pagePath: '/events/s',
  status: 'published',
  opensAt: '2026-11-27T04:00:00.000Z',
  closesAt: '2026-11-30T04:00:00.000Z',
  publishedAt: '2026-11-30T15:45:19.363Z',
  unavailable: false,
  results: null,
  snapshot: null,
  heldBack: [],
  decided: [],
  ...over,
});

test('live results win over the snapshot', () => {
  const e = historyEntry(base({ results: snap23.results, snapshot: { results: snap16.results, publishedAt: null } }));
  assert.equal(e.source, 'live');
  assert.equal(e.results.slug, 'listening-2026-11-23');
  assert.equal('snapshot' in e, false);
});

test('the snapshot stands in when the store cannot be read after the close', () => {
  const e = historyEntry(base({ status: 'closed', unavailable: true, publishedAt: null, snapshot: { results: snap23.results, publishedAt: snap23.source.publishedAt } }));
  assert.equal(e.source, 'snapshot');
  assert.equal(e.status, 'published');
  assert.equal(e.publishedAt, snap23.source.publishedAt);
  assert.equal(e.results.voters, 6);
});

test('no counts are shown for a ballot that is open or not yet open, even with a snapshot', () => {
  for (const status of ['open', 'not_open']) {
    const e = historyEntry(base({ status, snapshot: { results: snap23.results, publishedAt: null } }));
    assert.equal(e.results, null, status);
    assert.equal(e.source, null);
  }
});

test('newest meeting first', () => {
  const e = sortHistory([
    historyEntry(base({ slug: 'a', date: '2026-11-16' })),
    historyEntry(base({ slug: 'c', date: '2026-11-30' })),
    historyEntry(base({ slug: 'b', date: '2026-11-23' })),
  ]);
  assert.deepEqual(e.map((x) => x.slug), ['c', 'b', 'a']);
});

test('totals count published ballots, outcomes, held-back questions and room decisions', () => {
  const entries = [
    historyEntry(base({ results: snap23.results, heldBack: [{ key: 'q9', n: 9, question: 'x', objections: [] }], decided: ['a', 'b'] })),
    historyEntry(base({ slug: 'open', status: 'open' })),
  ];
  const t = historyTotals(entries);
  assert.equal(t.ballots, 2);
  assert.equal(t.published, 1);
  assert.equal(t.ballotsCast, 6);
  assert.equal(t.heldBack, 1);
  assert.equal(t.decidedInRoom, 2);
  const qs = snap23.results.questions.filter((q) => q.outcome.result !== 'no_votes');
  assert.equal(t.questionsDecided, qs.length);
  assert.equal(t.passed + t.notPassed + t.unresolved, qs.length);
});

test('outcome tones', () => {
  const q = (outcome) => ({ outcome });
  assert.equal(outcomeTone(q({ result: 'passed', yes: 3, no: 1 })), 'passed');
  assert.equal(outcomeTone(q({ result: 'winner', option: 'a', label: 'A' })), 'passed');
  assert.equal(outcomeTone(q({ result: 'not_passed', yes: 1, no: 3 })), 'not_passed');
  assert.equal(outcomeTone(q({ result: 'tie', options: [], labels: [] })), 'open');
  assert.equal(outcomeTone(q({ result: 'below_quorum', counted: { result: 'no_votes' } })), 'open');
  assert.equal(outcomeTone(q({ result: 'no_votes' })), 'neutral');
});

test('option percent', () => {
  assert.equal(optionPercent(4, 6), 67);
  assert.equal(optionPercent(0, 0), 0);
});
