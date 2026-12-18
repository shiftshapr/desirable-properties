import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LEARNING_PADS, getLearningPad, learningPadHref } from '../src/data/learning-pads.ts';

test('the bridges learning pad is listed with its Gov Hub layer and a page on this site', () => {
  const pad = getLearningPad('bridges');
  assert.ok(pad);
  assert.equal(pad.layer, 'the-overweb');
  assert.equal(learningPadHref('bridges'), '/pads/learn/bridges');
  assert.equal(getLearningPad('nope'), null);
});

test('learning pad slugs are unique and safe, and copy has no em dashes', () => {
  const slugs = LEARNING_PADS.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const p of LEARNING_PADS) {
    assert.match(p.slug, /^[a-z0-9-]+$/);
    assert.match(p.layer, /^[a-z0-9-]+$/);
    assert.ok(!/—/.test(p.title + p.description), p.slug);
  }
});

test('the page renders with Gov Hub\'s own pad script, from this environment\'s Gov Hub', () => {
  const embed = readFileSync(new URL('../src/components/pads/LearningPadEmbed.tsx', import.meta.url), 'utf8');
  assert.match(embed, /\/static\/js\/pad-render\.js/);
  const page = readFileSync(new URL('../src/app/pads/learn/[slug]/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /GOVHUB_PUBLIC_BASE_URL/);
  assert.match(page, /force-dynamic/);
});

// Pads from Gov Hub, without pull requests (17 Dec 2026): src/lib/pads/site-pads-core.ts.
import { createLastGoodCache, mergeSitePads, padsForSession, parseSitePads, sitePadsUrl } from '../src/lib/pads/site-pads-core.ts';

test('the site asks Gov Hub for the learning pads switched on for desirableproperties.org', () => {
  assert.equal(sitePadsUrl('https://dev.interfacehub.net/', 'learning'),
    'https://dev.interfacehub.net/api/pads/the-overweb/site/desirableproperties.org/?kind=learning');
});

test('Gov Hub answers are checked: bad slugs, missing titles, bad dates and repeats are dropped', () => {
  assert.equal(parseSitePads(null), null);
  assert.equal(parseSitePads({ error: 'x' }), null);
  const pads = parseSitePads({ pads: [
    { slug: 'trust', layer: 'the-overweb', title: 'Trust', description: 'A pad', sessions: ['2027-01-11', 'soon'] },
    { slug: '../etc', title: 'Bad' },
    { slug: 'untitled', title: '' },
    { slug: 'trust', title: 'Again' },
    { slug: 'no-layer', title: 'Defaults' },
  ] });
  assert.deepEqual(pads.map((p) => p.slug), ['trust', 'no-layer']);
  assert.deepEqual(pads[0].forSessions, ['2027-01-11']);
  assert.equal(pads[1].layer, 'the-overweb');
});

test('Gov Hub wins for a pad in both lists; repo-only pads stay until switched on in Gov Hub', () => {
  const repo = [{ slug: 'bridges', layer: 'the-overweb', title: 'Old title', description: '', forSessions: ['2026-12-14'] }];
  assert.deepEqual(mergeSitePads(null, repo), repo);
  const merged = mergeSitePads([{ slug: 'bridges', layer: 'the-overweb', title: 'New', description: 'd', forSessions: ['2027-01-04'] },
    { slug: 'trust', layer: 'the-overweb', title: 'Trust', description: '', forSessions: [] }], repo);
  assert.deepEqual(merged.map((p) => `${p.slug}:${p.title}`), ['bridges:New', 'trust:Trust']);
  assert.deepEqual(padsForSession(merged, '2027-01-04').map((p) => p.slug), ['bridges']);
  assert.deepEqual(padsForSession(merged, '2026-12-14'), []);
});

test('an outage never blanks the list: the last good answer keeps serving, then the disk copy', async () => {
  let t = 0;
  const cache = createLastGoodCache({ ttlMs: 1000, now: () => t });
  let calls = 0;
  const up = async () => { calls += 1; return ['a']; };
  const down = async () => { calls += 1; throw new Error('down'); };
  assert.deepEqual(await cache.get(up), ['a']);
  assert.deepEqual(await cache.get(down), ['a']); // still fresh: no call
  assert.equal(calls, 1);
  t = 5000;
  assert.deepEqual(await cache.get(down), ['a']); // stale, Gov Hub down: last good
  assert.equal(calls, 2);
  assert.deepEqual(await cache.get(async () => null), ['a']); // a bad answer counts as down

  const cold = createLastGoodCache({ ttlMs: 1000, now: () => t });
  assert.deepEqual(await cold.get(down, async () => ['disk']), ['disk']);
  // The disk copy is used but stays stale, so the next read tries Gov Hub again.
  assert.deepEqual(await cold.get(up), ['a']);
  const empty = createLastGoodCache({ ttlMs: 1000 });
  assert.equal(await empty.get(down, async () => { throw new Error('no file'); }), null);
});

test('pages read the list from Gov Hub, not only from the repo file', () => {
  for (const f of ['../src/app/pads/page.tsx', '../src/app/pads/learn/[slug]/page.tsx', '../src/lib/segments/segments.server.ts']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.match(src, /site-pads\.server/, f);
  }
  const session = readFileSync(new URL('../src/app/events/[slug]/page.tsx', import.meta.url), 'utf8');
  assert.match(session, /<SessionLearningPads date=\{MEETING\.date\}/);
});
