// Header links such as Workgroups > "Collaborate pages" (/workgroups#workgroups) must still scroll
// when the address already ends in that hash. The router treats that click as "no change" and does
// nothing, so the menu item looked dead on production (reported 15 Dec 2026).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sameDocumentHashTarget } from '../src/lib/same-page-hash.ts';

test('a link to the exact current address with a hash returns the target id', () => {
  const here = 'https://desirableproperties.org/workgroups#workgroups';
  assert.equal(sameDocumentHashTarget('/workgroups#workgroups', here), 'workgroups');
});

test('same page, other hash or no hash in the address: still handled by us', () => {
  assert.equal(sameDocumentHashTarget('/workgroups#workgroups', 'https://x.org/workgroups'), 'workgroups');
  assert.equal(sameDocumentHashTarget('/workgroups#workgroups', 'https://x.org/workgroups#top'), 'workgroups');
});

test('another page, no hash, query differences and other origins are left to the router', () => {
  assert.equal(sameDocumentHashTarget('/workgroups#workgroups', 'https://x.org/about'), null);
  assert.equal(sameDocumentHashTarget('/workgroups', 'https://x.org/workgroups'), null);
  assert.equal(sameDocumentHashTarget('/workgroups#workgroups', 'https://x.org/workgroups?a=1'), null);
  assert.equal(sameDocumentHashTarget('https://other.org/workgroups#workgroups', 'https://x.org/workgroups'), null);
  assert.equal(sameDocumentHashTarget('/workgroups#', 'https://x.org/workgroups'), null);
});

test('encoded ids are decoded', () => {
  assert.equal(sameDocumentHashTarget('/p#dp%201', 'https://x.org/p'), 'dp 1');
});
