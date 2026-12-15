import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const plan = JSON.parse(readFileSync(new URL('../src/data/session-plan.json', import.meta.url), 'utf8'));

test('session plan entries are well formed, one per date', () => {
  const dates = new Set();
  for (const s of plan.sessions) {
    assert.match(s.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(!dates.has(s.date), `duplicate ${s.date}`);
    dates.add(s.date);
    assert.ok(s.subject && s.subject.trim(), `${s.date} needs a subject`);
    assert.ok(['idea', 'proposed', 'confirmed'].includes(s.status), `${s.date}: bad status ${s.status}`);
    assert.ok(s.source, `${s.date} needs a source`);
  }
  for (const i of plan.ideas ?? []) assert.ok(i.subject);
});

import { checkPlanInput, missingSeedRows, nextSessionSubject, seedRows, sortPlan } from '../src/lib/sessions/session-plan-core.ts';

test('checkPlanInput: dated subjects default to proposed, undated to idea; a confirmed one needs a date', () => {
  assert.equal(checkPlanInput({ subject: 'Bridges', date: '2026-12-14' }).value.status, 'proposed');
  assert.equal(checkPlanInput({ subject: 'Bridges' }).value.status, 'idea');
  assert.equal(checkPlanInput({ subject: 'Bridges', status: 'confirmed' }).ok, false);
  assert.equal(checkPlanInput({ subject: '' }).ok, false);
  assert.equal(checkPlanInput({ subject: 'x', date: '14 Dec' }).ok, false);
});

test('nextSessionSubject asks only when the next session has no confirmed subject', () => {
  // Independent of the seed's current statuses: 14 Dec is made "proposed" here.
  const rows = sortPlan(seedRows(plan).map((r, i) => ({ ...r, id: String(i), updatedBy: 't', updatedAt: '', ...(r.date === '2026-12-14' ? { status: 'proposed' } : {}) })));
  const n = nextSessionSubject(rows, ['2026-12-07', '2026-12-14'], '2026-12-08');
  assert.equal(n.date, '2026-12-14');
  assert.equal(n.confirmed, false);
  const confirmed = rows.map((r) => (r.date === '2026-12-14' ? { ...r, status: 'confirmed' } : r));
  assert.equal(nextSessionSubject(confirmed, ['2026-12-14'], '2026-12-08').confirmed, true);
  assert.equal(nextSessionSubject(rows, ['2099-01-05'], '2026-12-08').row, null);
});

test('missingSeedRows adds only dated JSON rows whose date the table lacks', () => {
  const seed = seedRows(plan);
  const add = missingSeedRows(seed, ['2026-12-07', '2026-12-14', '2026-12-21', null]);
  assert.ok(add.every((r) => r.date && !['2026-12-07', '2026-12-14', '2026-12-21'].includes(r.date)));
  assert.ok(add.some((r) => r.date === '2026-12-28'));
  assert.equal(missingSeedRows(seed, seed.map((r) => r.date)).length, 0);
});
