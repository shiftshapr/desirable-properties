// The review of the edition in progress on /steering (Daveed, 30 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { deadlineText, partName, readBookReview, sortParts } from '../src/lib/book-review-core.ts';

test('the deadline reads the same for everyone, in Pacific time', () => {
  assert.equal(deadlineText('2026-12-31T19:00:00Z'), 'Thursday, December 31, 11:00 AM PT');
  assert.equal(deadlineText(null), '');
});

test('parts are named and listed in book order', () => {
  assert.deepEqual(sortParts(['applications', 'dp10', 'acknowledgements', 'dp02', 'rights', 'edition', 'ml-draft-026']).map(partName),
    ['Edition and license', 'Introduction', 'Rights', 'DP2', 'DP10', 'Applications', 'Acknowledgements']);
});

test('an older Gov Hub or no edition in progress shows nothing', () => {
  assert.equal(readBookReview({ edition: null }), null);
  assert.equal(readBookReview({ error: 'Not found' }), null);
  assert.equal(readBookReview({ edition: { id: '1.1', label: 'Version 1.1' } }).edition.id, '1.1');
});
