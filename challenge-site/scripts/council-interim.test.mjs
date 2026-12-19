// Council page (Daveed, 18 Dec 2026): show that the sitting council is the interim one and when the community
// vote that seated it was counted. The seating decision comes from Gov Hub's recent_decisions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { longDate, seatingDecision } from '../src/lib/council.ts';

const SEATING = {
  public_id: 'b04a4fcca1',
  kind: 'seating',
  title: 'Interim council seated',
  outcome: 'Yes 21, No 0, Abstain 3',
  decided_on: '2026-11-23',
  counts: { yes: 21, no: 0, abstain: 3, voters: 24 },
  source_label: '16 Nov meta-governance ballot, Q10',
  superseded_by: null,
};

test('seatingDecision picks the latest seating decision that is not superseded', () => {
  const older = { ...SEATING, public_id: 'old', decided_on: '2026-10-01', superseded_by: null };
  const replaced = { ...SEATING, public_id: 'gone', decided_on: '2026-12-01', superseded_by: 'x' };
  const other = { ...SEATING, public_id: 'rule', kind: 'rule', decided_on: '2026-12-10' };
  assert.equal(seatingDecision({ recent_decisions: [older, SEATING, replaced, other] }).public_id, 'b04a4fcca1');
  assert.equal(seatingDecision({ recent_decisions: [] }), null);
  assert.equal(seatingDecision(null), null);
});

test('longDate shows the date without shifting a day', () => {
  assert.equal(longDate('2026-11-23'), 'November 23, 2026');
  assert.equal(longDate('2026-11-23T17:05:00Z'), 'November 23, 2026');
  assert.equal(longDate(null), null);
  assert.equal(longDate('nope'), null);
});
