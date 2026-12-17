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
