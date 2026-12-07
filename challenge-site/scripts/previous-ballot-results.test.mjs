import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ballotResultsFor } from '../src/lib/sessions/previous-ballot-results.ts';
import { DP_ROUNDUP_EVENTS } from '../src/lib/dp-roundups.ts';

const gathering = (date) => DP_ROUNDUP_EVENTS.find((e) => e.kind === 'gathering' && e.date === date);

test('explicit ballotResults win', () => {
  assert.deepEqual(ballotResultsFor(gathering('2026-11-30')), { slug: 'listening-2026-11-23', pageHref: '/events/listening-2026-11-23', heading: 'Results of the 23 November ballot' });
});

test('without an explicit entry, a session carries the previous session\'s registered ballot', () => {
  const dec7 = { ...gathering('2026-12-07'), ballotResults: null };
  assert.deepEqual(ballotResultsFor(dec7), { slug: 'listening-2026-11-30', pageHref: '/events/listening-2026-11-30', heading: 'Results of the 30 November ballot' });
});

test('a session after one with no registered ballot yet carries nothing (no guessed slug)', () => {
  const dec14 = gathering('2026-12-14');
  const entries = [{ occurrence: { date: '2026-11-30' }, ballot: { slug: 'listening-2026-11-30', pagePath: '/events/listening-2026-11-30' } }];
  assert.equal(ballotResultsFor(dec14, undefined, entries), null);
  const withDec7 = [...entries, { occurrence: { date: '2026-12-07' }, ballot: { slug: 'listening-2026-12-07', pagePath: '/events/listening-2026-12-07' } }];
  assert.deepEqual(ballotResultsFor(dec14, undefined, withDec7), { slug: 'listening-2026-12-07', pageHref: '/events/listening-2026-12-07', heading: 'Results of the 7 December ballot' });
});

test('roundups and the launch carry no results', () => {
  const r = DP_ROUNDUP_EVENTS.find((e) => e.kind !== 'gathering');
  if (r) assert.equal(ballotResultsFor({ ...r, ballotResults: null }), null);
});
