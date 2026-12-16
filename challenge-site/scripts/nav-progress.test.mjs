// Page-loading bar: which link clicks show it (src/lib/nav-progress.ts). 15 Dec 2026: "Current session" took seconds
// to open with nothing on screen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { navProgressTarget } from '../src/lib/nav-progress.ts';

const HERE = 'https://desirableproperties.org/workgroups#workgroups';

test('a click on Current session (another page on this site) shows the bar', () => {
  assert.equal(navProgressTarget({ href: '/events/listening-2026-12-14' }, HERE), '/events/listening-2026-12-14');
  assert.equal(navProgressTarget({ href: 'https://desirableproperties.org/events', target: '_self' }, HERE), '/events');
});

test('clicks that stay on this page or leave the site do not', () => {
  assert.equal(navProgressTarget({ href: '/workgroups' }, HERE), null);
  assert.equal(navProgressTarget({ href: '#chat' }, HERE), null);
  assert.equal(navProgressTarget({ href: '/workgroups?tab=2' }, HERE), null);
  assert.equal(navProgressTarget({ href: 'https://book.desirableproperties.org/' }, HERE), null);
  assert.equal(navProgressTarget({ href: 'mailto:x@example.org' }, HERE), null);
  assert.equal(navProgressTarget({ href: null }, HERE), null);
});

test('new tabs, downloads and modified clicks do not', () => {
  assert.equal(navProgressTarget({ href: '/events', target: '_blank' }, HERE), null);
  assert.equal(navProgressTarget({ href: '/events', download: true }, HERE), null);
  assert.equal(navProgressTarget({ href: '/events', metaKey: true }, HERE), null);
  assert.equal(navProgressTarget({ href: '/events', ctrlKey: true }, HERE), null);
  assert.equal(navProgressTarget({ href: '/events', button: 1 }, HERE), null);
});
