// Session pad times in the reader's own time zone (owner, 3 Dec 2026).
// Run: node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --test scripts/local-time.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatLocal, formatLocalRange, localizeSegments, localizeText } from '../src/lib/local-time.ts';
import { pacificWithUtc } from '../src/lib/sessions/review-schedule.ts';

const REF = new Date('2026-12-03T20:00:00Z');
const CLOSE = '2026-12-04T04:40:00Z'; // Thu 3 Dec 8:40 PM PT

test('formatLocal names the zone', () => {
  assert.equal(formatLocal(CLOSE, { zone: 'America/Los_Angeles' }), 'Thu 3 Dec, 8:40 PM PST');
  assert.equal(formatLocal(CLOSE, { zone: 'Europe/Berlin', hour12: false }), 'Fri 4 Dec, 05:40 GMT+1');
  assert.equal(formatLocal(CLOSE, { zone: 'America/New_York', style: 'long' }), 'Thursday 3 December, 11:40 PM EST');
  assert.equal(formatLocal(CLOSE, { zone: 'Asia/Kolkata', style: 'time', hour12: false }), '10:10 GMT+5:30');
  assert.equal(formatLocal('2026-12-04T00:10:00Z', { zone: 'UTC', hour12: false }), 'Fri 4 Dec, 00:10 UTC');
});

test('pacificWithUtc text (review schedule notes)', () => {
  const s = `Voting runs 72 hours, until ${pacificWithUtc(CLOSE)}. Anyone signed in can vote.`;
  assert.equal(
    localizeText(s, { zone: 'Europe/London', hour12: false, ref: REF }),
    'Voting runs 72 hours, until Friday 4 December, 04:40 GMT. Anyone signed in can vote.',
  );
});

test('pacificAndUtc and shortPt forms', () => {
  assert.equal(localizeText('Closes Thu, Dec 3, 8:40 PM PT (04:40 UTC).', { zone: 'America/New_York', ref: REF }), 'Closes Thu 3 Dec, 11:40 PM EST.');
  assert.equal(localizeText('Voting open until Sun, Dec 6, 8:40 PM PT', { zone: 'Asia/Tokyo', hour12: false, ref: REF }), 'Voting open until Mon 7 Dec, 13:40 GMT+9');
});

test('hand-written forms in session data', () => {
  assert.equal(
    localizeText('Next meeting: Monday 7 December, 10:00 a.m. Pacific (6:00 p.m. UTC). We', { zone: 'Europe/London', ref: REF }),
    'Next meeting: Monday 7 December, 6:00 PM GMT. We',
  );
  assert.equal(
    localizeText('until Thursday 26 November, 8:00 PM PT (Friday 04:00 UTC).', { zone: 'America/Los_Angeles', ref: REF }),
    'until Thursday 26 November, 8:00 PM PST.',
  );
  assert.equal(localizeText('Thursday 26 November, 8:00 PM Pacific', { zone: 'UTC', hour12: false, ref: REF }), 'Friday 27 November, 04:00 UTC');
});

test('summer time (PDT) is handled', () => {
  assert.equal(localizeText('Wed, Jul 1, 10:00 AM PT (17:00 UTC)', { zone: 'UTC', hour12: false, ref: REF }), 'Wed 1 Jul, 17:00 UTC');
});

test('a time that does not check out is left as written', () => {
  // Wrong weekday, wrong UTC time: kept.
  assert.equal(localizeText('Friday 3 December, 8:40 PM PT', { zone: 'UTC', ref: REF }), 'Friday 3 December, 8:40 PM PT');
  assert.equal(localizeText('Thu, Dec 3, 8:40 PM PT (05:40 UTC)', { zone: 'UTC', ref: REF }), 'Thu, Dec 3, 8:40 PM PT (05:40 UTC)');
  // No zone: not a Pacific time.
  assert.deepEqual(localizeSegments('Monday 7 December, 10:00 a.m.', REF), ['Monday 7 December, 10:00 a.m.']);
});

test('meeting time range', () => {
  assert.equal(
    formatLocalRange('2026-11-30T18:00:00Z', '2026-11-30T19:30:00Z', { zone: 'Europe/Berlin', style: 'long', hour12: false }),
    'Monday 30 November, 19:00–20:30 GMT+1',
  );
});
