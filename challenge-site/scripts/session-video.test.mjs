// Run: node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --test scripts/session-video.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkVideoInput, videoOnTop, youtubeIdFrom } from '../src/lib/sessions/session-video-core.ts';

const ID = 'dQw4w9WgXcQ';

test('youtubeIdFrom reads ids and the usual links, and refuses anything else', () => {
  for (const v of [ID, `https://www.youtube.com/watch?v=${ID}&t=5`, `https://youtu.be/${ID}?si=x`, `https://www.youtube.com/embed/${ID}`,
    `https://youtube.com/live/${ID}`, `https://m.youtube.com/shorts/${ID}`, `https://www.youtube-nocookie.com/embed/${ID}`]) {
    assert.equal(youtubeIdFrom(v), ID, v);
  }
  for (const v of ['', 'abc', `https://vimeo.com/${ID}`, `https://evil.example/watch?v=${ID}`, `javascript:alert(1)`]) {
    assert.equal(youtubeIdFrom(v), null, v);
  }
});

test('checkVideoInput needs a known session and a real video', () => {
  const slugs = ['listening-2026-12-07'];
  assert.deepEqual(checkVideoInput({ slug: 'listening-2026-12-07', youtube: `https://youtu.be/${ID}`, title: ' T ' }, slugs),
    { problems: [], slug: 'listening-2026-12-07', youtubeId: ID, title: 'T' });
  assert.equal(checkVideoInput({ slug: 'nope', youtube: ID }, slugs).problems.length, 1);
  assert.equal(checkVideoInput({ slug: 'listening-2026-12-07', youtube: 'x' }, slugs).problems.length, 1);
  assert.equal(checkVideoInput(null, slugs).problems.length, 2);
});

test('video is on top from the end of the meeting until verification closes', () => {
  const heldTo = '2026-12-07T19:43:00Z';
  const closes = '2026-12-10T04:40:00Z';
  assert.equal(videoOnTop(new Date('2026-12-07T19:00:00Z'), heldTo, closes), false, 'during the meeting');
  assert.equal(videoOnTop(new Date('2026-12-07T20:00:00Z'), heldTo, null), true, 'draft pending approval');
  assert.equal(videoOnTop(new Date('2026-12-09T00:00:00Z'), heldTo, closes), true, 'verification open');
  assert.equal(videoOnTop(new Date(closes), heldTo, closes), false, 'verification closed: ballot takes the top');
});
