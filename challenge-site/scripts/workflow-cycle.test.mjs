// Run: node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --test scripts/workflow-cycle.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkWorkflowEvent, coveredSteps, cycleDateList, cycleSummary, dueTime, evaluateCycle } from '../src/lib/workflows/cycle-core.ts';

const DEF = JSON.parse(readFileSync(new URL('../src/data/workflows/dp-weekly-cycle.json', import.meta.url), 'utf8'));
const TZ = 'America/Los_Angeles';

// The 14 Dec 2026 cycle with the review opened on the meeting day before 8 PM PT (phase clock 8 PM PT).
const ANCHORS = {
  prevVoteClose: '2026-12-14T04:00:00.000Z',
  meetingStart: '2026-12-14T18:00:00.000Z',
  meetingEnd: '2026-12-14T19:33:00.000Z',
  reviewOpen: '2026-12-15T04:00:00.000Z',
  reviewClose: '2026-12-17T04:00:00.000Z',
  ballotOpen: '2026-12-18T04:00:00.000Z',
  voteClose: '2026-12-21T04:00:00.000Z',
  nextMeetingStart: '2026-12-21T18:00:00.000Z',
};
const ev = (step, status, at, detail = null, source = 'box2') => ({ workflow: 'dp-weekly-cycle', cycle: '2026-12-14', step, status, at, detail, source });
const row = (rows, id) => rows.find((r) => r.id === id);

test('every step has a known phase, runner and anchor, and ids are unique', () => {
  const phases = new Set(DEF.phases.map((p) => p.id));
  const ids = new Set();
  for (const s of DEF.steps) {
    assert.ok(phases.has(s.phase), s.id);
    assert.ok(['box1', 'box2', 'laptop', 'person', 'site'].includes(s.runner), s.id);
    assert.ok(s.due.anchor in DEF.anchors, s.id);
    assert.ok(s.evidence.site || s.evidence.report, `${s.id} needs a way to be seen`);
    assert.ok(!ids.has(s.id), s.id);
    ids.add(s.id);
  }
});

test('weekday due times land on the right Pacific day and hour', () => {
  // Ballot opens Thu 17 Dec 8 PM PT; Friday reminder due Fri 18 Dec 8 AM PT + 1 h = 17:00 UTC.
  assert.equal(dueTime({ anchor: 'ballotOpen', nextWeekday: 5, atTime: '08:00', plusMinutes: 60 }, ANCHORS, TZ), '2026-12-18T17:00:00.000Z');
  assert.equal(dueTime({ anchor: 'ballotOpen', nextWeekday: 0, atTime: '08:00' }, ANCHORS, TZ), '2026-12-20T16:00:00.000Z');
  assert.equal(dueTime({ anchor: 'meetingEnd', plusMinutes: 120 }, ANCHORS, TZ), '2026-12-14T21:33:00.000Z');
  assert.equal(dueTime({ anchor: 'nope' }, ANCHORS, TZ), null);
});

test('a past-due step with no evidence is missed when a reporter covers it, blind when nothing can see it', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const base = { definition: DEF, cycle: '2026-12-14', anchors: ANCHORS, facts: {}, now };
  const blind = evaluateCycle({ ...base, events: [] });
  assert.equal(row(blind, 'draft-built').status, 'blind');
  const covered = evaluateCycle({ ...base, events: [], covered: new Set(['draft-built']) });
  assert.equal(row(covered, 'draft-built').status, 'missed');
});

test('a site fact or an ok event marks a step done; late when after its due time', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const rows = evaluateCycle({
    definition: DEF, cycle: '2026-12-14', anchors: ANCHORS, now,
    facts: { 'review-opened': { done: true, at: '2026-12-15T03:00:00Z' }, 'session-registered': { done: true, at: null } },
    events: [ev('draft-built', 'ok', '2026-12-14T20:05:00Z'), ev('review-open-mail', 'ok', '2026-12-15T07:00:00Z')],
  });
  assert.equal(row(rows, 'review-opened').status, 'done');
  assert.equal(row(rows, 'draft-built').status, 'done');
  assert.equal(row(rows, 'review-open-mail').status, 'late', 'due 05:00, sent 07:00');
  assert.equal(row(rows, 'page-live').status, 'done');
});

test('a failure stays loud until a later success', () => {
  const now = new Date('2026-12-14T21:00:00Z');
  const base = { definition: DEF, cycle: '2026-12-14', anchors: ANCHORS, facts: {}, now };
  const failed = evaluateCycle({ ...base, events: [ev('video-posted', 'fail', '2026-12-14T20:07:00Z', 'Recording was 11 s long')] });
  assert.equal(row(failed, 'video-posted').status, 'failed');
  assert.equal(row(failed, 'video-posted').detail, 'Recording was 11 s long');
  const fixed = evaluateCycle({ ...base, events: [ev('video-posted', 'fail', '2026-12-14T20:07:00Z'), ev('video-posted', 'ok', '2026-12-14T20:50:00Z')] });
  assert.equal(row(fixed, 'video-posted').status, 'done');
});

test('future steps wait; those due within a day are due; unknown anchors wait', () => {
  const now = new Date('2026-12-17T06:00:00Z');
  const rows = evaluateCycle({ definition: DEF, cycle: '2026-12-14', anchors: { ...ANCHORS, prevVoteClose: null }, facts: {}, events: [], now });
  assert.equal(row(rows, 'ballot-open-mail').status, 'due');
  assert.equal(row(rows, 'results-published').status, 'waiting');
  assert.equal(row(rows, 'prev-results-published').status, 'waiting');
  const sum = cycleSummary(rows);
  assert.equal(sum.next.label, row(rows, 'ballot-open-mail').label);
});

test('events of other cycles or workflows are ignored; coverage comes from the latest event per source', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const rows = evaluateCycle({
    definition: DEF, cycle: '2026-12-14', anchors: ANCHORS, facts: {}, now,
    events: [{ ...ev('draft-built', 'ok', '2026-12-14T20:00:00Z'), cycle: '2026-12-07' }],
  });
  assert.notEqual(row(rows, 'draft-built').status, 'done');
  const cov = coveredSteps([ev('_coverage', 'ok', '2026-12-14T20:00:00Z', 'a,b'), ev('_coverage', 'ok', '2026-12-14T21:00:00Z', 'c')]);
  assert.deepEqual([...cov], ['c']);
});

test('checkWorkflowEvent accepts real steps and refuses the rest', () => {
  assert.deepEqual(checkWorkflowEvent({ cycle: '2026-12-14', step: 'draft-built', status: 'ok', at: '2026-12-14T20:00:00Z' }, DEF).problems, []);
  assert.deepEqual(checkWorkflowEvent({ cycle: '2026-12-14', step: '_coverage', status: 'ok', detail: 'draft-built' }, DEF).problems, []);
  assert.equal(checkWorkflowEvent({ cycle: '14 Dec', step: 'nope', status: 'done' }, DEF).problems.length, 3);
  assert.equal(checkWorkflowEvent({ workflow: 'other', cycle: '2026-12-14', step: 'draft-built', status: 'ok' }, DEF).problems.length, 1);
});

test('a step done by a person instead of its job shows as done by hand', () => {
  const rows = evaluateCycle({
    definition: DEF, cycle: '2026-12-14', anchors: ANCHORS, facts: {}, now: new Date('2026-12-14T21:00:00Z'),
    events: [ev('prev-results-published', 'manual', '2026-12-14T15:43:00Z', 'Published by hand')],
  });
  assert.equal(row(rows, 'prev-results-published').status, 'manual');
  assert.equal(cycleSummary(rows).manual, 1);
});

test('cycle dates: a new week appears on its own, up to next Monday (21 Dec 2026)', () => {
  const known = ['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14'];
  assert.deepEqual(cycleDateList(known, '2026-12-21').slice(-3), ['2026-12-14', '2026-12-21', '2026-12-28']);
  assert.deepEqual(cycleDateList(known, '2026-12-20').slice(-2), ['2026-12-14', '2026-12-21']);
  assert.deepEqual(cycleDateList(known, '2026-12-10'), known);
  assert.deepEqual(cycleDateList([], '2026-12-21'), []);
});
