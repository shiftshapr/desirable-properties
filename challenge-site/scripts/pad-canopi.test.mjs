import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SITE_PAD_CANOPI, govHubPadUrl, padCanopiFromGovHub, sitePadCanopiOn } from '../src/lib/pads/pad-canopi.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('no pad in this repo starts with Canopi on', () => {
  assert.deepEqual(Object.values(SITE_PAD_CANOPI).filter(Boolean), []);
  assert.equal(sitePadCanopiOn('/pads/proposals/f5eb3e2d'), false);
});

test('one pad can be switched on or off, and its own entry wins over its kind', () => {
  const s = { '/pads/proposals/aaaaaaaa': true, '/pads/meetings/*': true, '/pads/meetings/2026-11-20-x': false };
  assert.equal(sitePadCanopiOn('/pads/proposals/aaaaaaaa', s), true);
  assert.equal(sitePadCanopiOn('/pads/proposals/aaaaaaaa/?ref=inv#top', s), true);
  assert.equal(sitePadCanopiOn('/pads/proposals/bbbbbbbb', s), false);
  assert.equal(sitePadCanopiOn('/pads/meetings/other', s), true);
  assert.equal(sitePadCanopiOn('/pads/meetings/2026-11-20-x', s), false);
});

test('private kinds never load it, whatever the settings say', () => {
  const s = { '/pads/ideas/*': true, '/pads/propose/mine': true };
  assert.equal(sitePadCanopiOn('/pads/ideas/rough', s), false);
  assert.equal(sitePadCanopiOn('/pads/propose/mine', s), false);
  for (const kind of ['ideas', 'propose']) assert.doesNotMatch(read(`../src/app/pads/${kind}/[slug]/page.tsx`), /PadCanopi/);
});

test('a Gov Hub pad follows Gov Hub: only a clear yes on a pad that is not private turns it on', () => {
  assert.equal(govHubPadUrl('https://interfacehub.net/', 'the-overweb', 'bridges'), 'https://interfacehub.net/api/pads/the-overweb/bridges/');
  assert.equal(padCanopiFromGovHub({ pad: { canopi: true, visibility: 'public' } }), true);
  assert.equal(padCanopiFromGovHub({ pad: { canopi: true, visibility: 'unlisted' } }), true);
  for (const body of [null, {}, { error: 'x' }, { pad: {} }, { pad: { canopi: false } }, { pad: { canopi: 'true' } }, { pad: { canopi: true, visibility: 'private' } }]) {
    assert.equal(padCanopiFromGovHub(body), false, JSON.stringify(body));
  }
});

test('every public kind of pad page has the switch', () => {
  for (const page of ['learn/[slug]', 'features/[slug]', 'book-club']) assert.match(read(`../src/app/pads/${page}/page.tsx`), /<GovHubPadCanopi /, page);
  for (const page of ['proposals/[id]', 'meetings/[slug]']) assert.match(read(`../src/app/pads/${page}/page.tsx`), /<SitePadCanopi /, page);
});
