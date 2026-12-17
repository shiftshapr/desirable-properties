// Idea pads (Gov Hub pad kind `idea`): only the pad's own reads and actions are forwarded to Gov Hub, and the small
// rules the page shows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  answerLine,
  changedFields,
  currentText,
  EXISTS_STATUS_LABEL,
  existsGroups,
  isPictureLink,
  ideaMailLine,
  ideaPadApiPath,
  isIdeaSlug,
  publicIdeasApiPath,
} from '../src/lib/pads/idea-pad-core.ts';

test('only the pad’s own paths are forwarded', () => {
  const base = '/api/pads/the-overweb/larahna-how-we-are-together/idea/idea/';
  assert.equal(ideaPadApiPath('larahna-how-we-are-together', [], 'GET'), base);
  assert.equal(ideaPadApiPath('larahna-how-we-are-together', ['me'], 'GET'), `${base}me/`);
  for (const a of ['answer', 'edit', 'use', 'dismiss', 'ready', 'reopen', 'open', 'close', 'comment', 'hide', 'invite', 'uninvite', 'suggest', 'release', 'proposed']) {
    assert.equal(ideaPadApiPath('larahna-how-we-are-together', [a], 'POST'), `${base}${a}/`);
  }
  assert.equal(ideaPadApiPath('larahna-how-we-are-together', ['me'], 'POST'), null);
  assert.equal(ideaPadApiPath('larahna-how-we-are-together', ['answer'], 'GET'), null);
  assert.equal(ideaPadApiPath('larahna-how-we-are-together', ['draft'], 'POST'), null);
  assert.equal(ideaPadApiPath('larahna-how-we-are-together', ['answer', 'x'], 'POST'), null);
  assert.equal(ideaPadApiPath('../admin', [], 'GET'), null);
  assert.equal(isIdeaSlug('Justice'), false);
  assert.equal(publicIdeasApiPath(), '/api/pads/the-overweb/idea-pads/');
});

test('what the page shows', () => {
  const f = { id: 'how', label: 'How it would work', hint: null, text: 'A place.', from: ['place'] };
  assert.equal(currentText(f, null), 'A place.');
  assert.equal(currentText(f, { fields: { how: 'A place and time.' } }), 'A place and time.');
  assert.equal(currentText(f, { fields: { how: '' } }), '');
  assert.equal(answerLine({ choice: 'yes', text: null }), 'Yes');
  assert.equal(answerLine({ choice: 'no', text: 'Two processes.' }), 'No. Two processes.');
  assert.equal(answerLine({ choice: null, text: 'Each other.' }), 'Each other.');
  assert.equal(answerLine(undefined), '');
  assert.deepEqual(changedFields([f, { id: 'idea' }], { how: 'a', idea: 'b' }, { how: 'c', idea: 'b' }), ['how']);
  assert.equal(ideaMailLine({ person: 'Justice', title: 'A welcome team and Deepi Live', comments: 0 }), 'Justice: A welcome team and Deepi Live');
  assert.equal(ideaMailLine({ person: 'Justice', title: 'A welcome team', comments: 1 }), 'Justice: A welcome team (1 comment)');
});

test('what already exists: grouped live, built, planned, and labelled plainly', () => {
  const it = (id, status) => ({ id, title: id, text: 't', status, since: null, links: [], relatesTo: [] });
  const ex = { title: 'What already exists', intro: null, asOf: null, items: [it('map', 'planned'), it('a', 'live'), it('s', 'built'), it('b', 'live')] };
  assert.deepEqual(existsGroups(ex).map((g) => [g.status, g.items.map((i) => i.id)]), [['live', ['a', 'b']], ['built', ['s']], ['planned', ['map']]]);
  assert.deepEqual(existsGroups({ ...ex, items: [it('a', 'live')] }).map((g) => g.status), ['live']);
  assert.deepEqual(existsGroups(null), []);
  assert.deepEqual(existsGroups(undefined), []);
  assert.equal(EXISTS_STATUS_LABEL.planned, 'Planned, not built');
  assert.equal(EXISTS_STATUS_LABEL.built, 'Built, not released yet');
});

test('picture links on what-exists items show as pictures; others stay links', () => {
  assert.equal(isPictureLink('https://interfacehub.net/static/images/idea-pads/deepi-in-zoom/1-meeting-hand.png'), true);
  assert.equal(isPictureLink('/static/x.JPG?v=2'), true);
  assert.equal(isPictureLink('https://desirableproperties.org/lead'), false);
  assert.equal(isPictureLink('javascript:alert(1).png'), false);
  assert.equal(isPictureLink('//evil.example/x.png'), false);
});
