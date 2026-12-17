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

// Pads listed in Gov Hub show here with no change to this site (interface-gov-hub docs/PAD-LISTING.md; owner, 17 Dec 2026).
import { learningPadsFor, mergeLearningPads, parseListed } from '../src/lib/pads/listed-pads-core.ts';

test('Gov Hub list: malformed entries are dropped, dates and URLs checked', () => {
  const got = parseListed({
    pads: [
      { layer: 'the-overweb', slug: 'bridges', kind: 'learning', title: ' Bridges ', sessions: ['2026-12-14', '14 Dec'], govHubUrl: 'https://interfacehub.net/pads/the-overweb/bridges/' },
      { layer: 'the-overweb', slug: '../x', kind: 'learning', title: 'Bad slug' },
      { layer: 'the-overweb', slug: 'no-title', kind: 'learning', title: '  ' },
      { layer: 'the-overweb', slug: 'js', kind: 'learning', title: 'JS', govHubUrl: 'javascript:alert(1)' },
      null,
    ],
  });
  assert.deepEqual(got.map((p) => p.slug), ['bridges', 'js']);
  assert.equal(got[0].title, 'Bridges');
  assert.deepEqual(got[0].sessions, ['2026-12-14']);
  assert.equal(got[1].govHubUrl, undefined);
  assert.deepEqual(parseListed(null), []);
  assert.deepEqual(parseListed({ pads: 'x' }), []);
});

test('merge: Gov Hub wins for a slug, code pads stay as a fallback, other kinds are not learning pads', () => {
  const code = [
    { slug: 'bridges', layer: 'the-overweb', title: 'Old title', description: 'Code description', forSessions: ['2026-12-14'] },
    { slug: 'only-code', layer: 'the-overweb', title: 'Only in code', description: 'x' },
  ];
  const listed = [
    { layer: 'the-overweb', slug: 'bridges', kind: 'learning', title: 'Bridges', description: 'Live', sessions: ['2026-12-14', '2027-01-04'] },
    { layer: 'other', slug: 'bridges', kind: 'learning', title: 'Duplicate slug', sessions: [] },
    { layer: 'the-overweb', slug: 'new-one', kind: 'learning', title: 'New', subtitle: 'Sub', sessions: [] },
    { layer: 'the-overweb', slug: 'an-idea', kind: 'idea', title: 'Idea', sessions: ['2026-12-14'] },
  ];
  const m = mergeLearningPads(code, listed);
  assert.deepEqual(m.map((p) => p.slug), ['bridges', 'new-one', 'only-code']);
  assert.equal(m[0].title, 'Bridges');
  assert.deepEqual(m[0].forSessions, ['2026-12-14', '2027-01-04']);
  assert.equal(m[1].description, 'Sub');
  assert.equal(m[1].forSessions, undefined);
  assert.deepEqual(learningPadsFor(m, '2027-01-04').map((p) => p.slug), ['bridges']);
  // Gov Hub down: the code list is used as is.
  assert.deepEqual(mergeLearningPads(code, []).map((p) => p.slug), ['bridges', 'only-code']);
});

test('pages read the list from Gov Hub, not only from code', () => {
  const page = readFileSync(new URL('../src/app/pads/learn/[slug]/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /findLearningPad/);
  const index = readFileSync(new URL('../src/app/pads/page.tsx', import.meta.url), 'utf8');
  assert.match(index, /learningPads\(\)/);
  const session = readFileSync(new URL('../src/app/events/[slug]/page.tsx', import.meta.url), 'utf8');
  assert.match(session, /learningPadsFor\(await learningPads\(\), SESSION\.date\)/);
});
