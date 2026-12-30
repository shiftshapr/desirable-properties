import assert from 'node:assert/strict';
import test from 'node:test';
import { padInHref, parsePlace, placeFor, rowToLandOn } from '../src/lib/steering-place.ts';

const place = { path: '/steering?show=mine', pad: 'aaaaaaaa', next: ['bbbbbbbb', 'cccccccc'], folded: false, y: 900, at: 1000 };
const raw = JSON.stringify(place);

test('only a proposal pad link counts', () => {
  assert.equal(padInHref('/pads/proposals/AAAAAAAA'), 'aaaaaaaa');
  assert.equal(padInHref('/steering/ML-Draft-026'), null);
  assert.equal(padInHref(null), null);
});

test('the way back never leaves the steering pages', () => {
  assert.equal(parsePlace(JSON.stringify({ ...place, path: '//evil.example' })), null);
  assert.equal(parsePlace(JSON.stringify({ ...place, path: '/steering.evil' })), null);
  assert.equal(parsePlace('not json'), null);
  assert.deepEqual(parsePlace(raw), place);
});

test('a pad leads back to the list that opened it, and keeps it for the tab', () => {
  assert.equal(placeFor('aaaaaaaa-1111', raw, null, 2000), raw);
  assert.equal(placeFor('dddddddd', raw, null, 2000), null, 'another pad, opened another way');
  assert.equal(placeFor('dddddddd', null, raw, 2000), raw, 'the revised version, in the same tab');
  assert.equal(placeFor('aaaaaaaa', raw, null, 1000 + 13 * 3600 * 1000), null, 'a day later');
});

test('lands on the item, or on the next one once it has been decided', () => {
  const rows = (...r) => r.map(([id, folded]) => ({ id, folded }));
  assert.equal(rowToLandOn(place, rows(['aaaaaaaa', false], ['bbbbbbbb', false])), 'aaaaaaaa');
  assert.equal(rowToLandOn(place, rows(['bbbbbbbb', false], ['aaaaaaaa', true])), 'bbbbbbbb');
  assert.equal(rowToLandOn(place, rows(['cccccccc', false], ['bbbbbbbb', true])), 'cccccccc');
  assert.equal(rowToLandOn({ ...place, folded: true }, rows(['aaaaaaaa', true])), 'aaaaaaaa');
  assert.equal(rowToLandOn(place, []), null);
});
