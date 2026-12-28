// /2026 and /2026/months: twelve months in order, the numbers and the December line change only when Version 1.1 is
// published, and no em dash slips into the wording. Run: npm run test:year-in-review
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { yearMonths, yearNumbers } from '../src/data/year-in-review-2026.ts';

const NOW = new Date('2026-12-29T12:00:00Z');
const V11 = { contributors: '80', proposals: '2,200' };

test('twelve months, January to December', () => {
  const months = yearMonths(NOW, false);
  assert.equal(months.length, 12);
  assert.equal(months[0].month, 'January');
  assert.equal(months[11].month, 'December');
  assert.match(months[11].text, /due on the 31st/);
  assert.doesNotMatch(yearMonths(NOW, true)[11].text, /due on/);
});

test('the Version 1.1 numbers show only once it is published and counted', () => {
  const values = (...args) => yearNumbers(NOW, ...args).map((n) => n.value);
  assert.deepEqual(values(null, false), ['24', '72', '1,635', '6']);
  assert.deepEqual(values(null, true), ['24', '72', '1,635', '6'], 'published but not counted yet');
  assert.deepEqual(values(V11, false), ['24', '72', '1,635', '6'], 'counted but not published yet');
  assert.deepEqual(values(V11, true), ['24', '80', '2,200', '6']);
});

test('no em dashes on either page', () => {
  for (const file of ['src/data/year-in-review-2026.ts', 'src/app/2026/page.tsx', 'src/app/2026/months/page.tsx']) {
    assert.doesNotMatch(readFileSync(path.join(import.meta.dirname, '..', file), 'utf8'), /\u2014/, file);
  }
});
