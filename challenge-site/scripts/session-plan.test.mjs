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
