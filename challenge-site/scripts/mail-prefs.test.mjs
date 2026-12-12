// DP mailing-list preferences: one level, two toggles, leave vs pause (Daveed, 12 Dec 2026).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allowsMail,
  applyMailPrefChange,
  categoryForBallotStage,
  defaultPreference,
  listUnsubscribeHeaders,
  mailPrefFooterHtml,
  mailPrefLinks,
  MAIL_CATEGORIES,
} from '../src/lib/mail-prefs/mail-prefs-core.ts';

const NOW = new Date('2026-12-12T21:00:00Z');
const pref = (over = {}) => ({ ...defaultPreference('a@example.org'), ...over });

test('no row means everything on (today\'s behaviour)', () => {
  for (const c of MAIL_CATEGORIES) assert.equal(allowsMail(null, c, NOW), true, c);
  for (const c of MAIL_CATEGORIES) assert.equal(allowsMail(pref(), c, NOW), true, c);
});

test('key moments: verification and voting open only, no reminders', () => {
  const p = pref({ level: 'key' });
  assert.equal(allowsMail(p, 'verification_open', NOW), true);
  assert.equal(allowsMail(p, 'voting_open', NOW), true);
  assert.equal(allowsMail(p, 'voting_reminder', NOW), false);
  assert.equal(allowsMail(p, 'voting_last_call', NOW), false);
  assert.equal(allowsMail(p, 'book_club', NOW), true, 'book club is its own toggle');
  assert.equal(allowsMail(p, 'coeditor', NOW), true, 'co-editor notices are their own toggle');
});

test('off stops session mail but leaves the two toggles to themselves', () => {
  const p = pref({ level: 'off' });
  for (const c of ['verification_open', 'voting_open', 'voting_reminder', 'voting_last_call', 'announcement']) {
    assert.equal(allowsMail(p, c, NOW), false, c);
  }
  assert.equal(allowsMail(p, 'coeditor', NOW), true);
  assert.equal(allowsMail(p, 'book_club', NOW), true);
});

test('toggles turn off co-editor notices and the book club reading', () => {
  assert.equal(allowsMail(pref({ coeditor: false }), 'coeditor', NOW), false);
  assert.equal(allowsMail(pref({ bookClub: false }), 'book_club', NOW), false);
  assert.equal(allowsMail(pref({ coeditor: false }), 'voting_open', NOW), true);
});

test('leaving stops everything and is recorded with its reason', () => {
  const r = applyMailPrefChange(pref(), { action: 'leave', reason: 'not_my_focus' }, NOW);
  assert.ok(r.ok);
  assert.equal(r.pref.leftAt, NOW.toISOString());
  assert.equal(r.pref.reason, 'not_my_focus');
  assert.equal(r.event.action, 'leave');
  for (const c of MAIL_CATEGORIES) assert.equal(allowsMail(r.pref, c, NOW), false, c);
});

test('a pause lasts 30 days, is not leaving, and ends by itself', () => {
  const r = applyMailPrefChange(pref({ level: 'key' }), { action: 'pause' }, NOW);
  assert.ok(r.ok);
  assert.equal(r.pref.leftAt, null);
  assert.equal(r.pref.reason, 'just_pausing');
  assert.equal(r.pref.pausedUntil, '2027-01-11T21:00:00.000Z');
  assert.equal(allowsMail(r.pref, 'voting_open', NOW), false);
  assert.equal(allowsMail(r.pref, 'voting_open', new Date('2027-01-11T21:00:01Z')), true);
  assert.equal(r.pref.level, 'key', 'their level comes back after the pause');
});

test('lowering the level keeps the reason; raising it does not invent one', () => {
  const down = applyMailPrefChange(pref(), { action: 'set', level: 'key', reason: 'too_much_mail' }, NOW);
  assert.ok(down.ok);
  assert.equal(down.pref.reason, 'too_much_mail');
  const up = applyMailPrefChange(pref({ level: 'key' }), { action: 'set', level: 'reminders', reason: 'too_much_mail' }, NOW);
  assert.ok(up.ok);
  assert.equal(up.pref.reason, null);
});

test('choosing a level or rejoining brings someone back on the list', () => {
  const left = pref({ leftAt: '2026-12-01T00:00:00Z', level: 'off' });
  const set = applyMailPrefChange(left, { action: 'set', level: 'key' }, NOW);
  assert.ok(set.ok);
  assert.equal(set.pref.leftAt, null);
  const rejoin = applyMailPrefChange(left, { action: 'rejoin' }, NOW);
  assert.ok(rejoin.ok);
  assert.equal(rejoin.pref.leftAt, null);
  assert.equal(rejoin.pref.level, 'reminders');
});

test('bad input is refused', () => {
  assert.deepEqual(applyMailPrefChange(pref(), { action: 'set', level: 'loud' }, NOW), { ok: false, error: 'invalid_level' });
  assert.deepEqual(applyMailPrefChange(pref(), { action: 'nuke' }, NOW), { ok: false, error: 'invalid_action' });
  const r = applyMailPrefChange(pref(), { action: 'leave', reason: 'made up' }, NOW);
  assert.ok(r.ok);
  assert.equal(r.pref.reason, null);
});

test('ballot-mail stages map to categories', () => {
  assert.equal(categoryForBallotStage('open'), 'voting_open');
  assert.equal(categoryForBallotStage('friday'), 'voting_reminder');
  assert.equal(categoryForBallotStage('saturday'), 'voting_reminder');
  assert.equal(categoryForBallotStage('sunday'), 'voting_reminder');
  assert.equal(categoryForBallotStage('thanks'), 'voting_reminder');
  assert.equal(categoryForBallotStage('final'), 'voting_last_call');
});

test('every email footer carries the two links and one-click headers', () => {
  const l = mailPrefLinks('https://desirableproperties.org/', 'tok 1');
  assert.equal(l.manage, 'https://desirableproperties.org/mail-preferences?t=tok%201');
  assert.equal(l.leave, 'https://desirableproperties.org/mail-preferences?t=tok%201&leave=1');
  const html = mailPrefFooterHtml('https://desirableproperties.org', 'abc');
  assert.match(html, />Manage preferences</);
  assert.match(html, />Leave the active DP list</);
  assert.match(html, /mail-preferences\?t=abc&amp;leave=1/);
  assert.deepEqual(listUnsubscribeHeaders('https://desirableproperties.org', 'abc'), {
    'List-Unsubscribe': '<https://desirableproperties.org/api/mail-preferences/leave?t=abc>',
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  });
});

test('box2 export: a row becomes allows per category, with footer links', async () => {
  const { personEntry } = await import('./mail-prefs-export.mjs');
  const e = personEntry('a@example.org', { level: 'key', coeditor: false, book_club: true, paused_until: null, left_at: null }, 'tok', 'https://desirableproperties.org', NOW);
  assert.equal(e.allows.voting_open, true);
  assert.equal(e.allows.voting_reminder, false);
  assert.equal(e.allows.coeditor, false);
  assert.match(e.footerHtml, /Leave the active DP list/);
  assert.equal(e.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  const none = personEntry('b@example.org', undefined, null, 'https://desirableproperties.org', NOW);
  assert.equal(none.allows.voting_last_call, true, 'no row = today\'s defaults');
  assert.equal(none.links, undefined);
});
