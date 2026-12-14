import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registryBallots, withWindow } from './ops-ballots.mjs';
import { SESSION_ENTRIES } from '../src/data/sessions/registry.ts';

test('every registry ballot is listed, including the clock-driven 7 Dec one', () => {
  const all = registryBallots();
  for (const e of SESSION_ENTRIES) if (e.ballot) assert.equal(all[e.ballot.slug], e.ballot);
  assert.ok(all['listening-2026-12-07'], 'the 7 Dec ballot is listed');
});

test('withWindow keeps literal times and fills clock-driven ones from Gov Hub', () => {
  const view = { opens_at: '2026-12-11T04:40:00.000Z', closes_at: '2026-12-14T13:40:00.000Z' };
  const literal = { slug: 'a', opensAt: '2026-11-01T00:00:00.000Z', closesAt: '2026-11-02T00:00:00.000Z', questions: [] };
  assert.equal(withWindow(literal, view), literal);
  const clock = { slug: 'b', questions: [] };
  assert.deepEqual(withWindow(clock, view), { ...clock, opensAt: view.opens_at, closesAt: view.closes_at });
  const none = withWindow(clock, null);
  assert.equal(none.closesAt, undefined);
});
