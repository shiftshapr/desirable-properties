import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bareAddress, buildFireText, buildMime, FIRE_TEXT_LIMIT, isAuthenticatedFrom, safeEqual, splitReply,
} from '../src/lib.js';

test('bareAddress', () => {
  assert.equal(bareAddress('Daveed <Daveed@Bridgit.io>'), 'daveed@bridgit.io');
  assert.equal(bareAddress(' daveed@bridgit.io '), 'daveed@bridgit.io');
  assert.equal(bareAddress(''), '');
});

test('auth: DKIM pass for bridgit.io accepted', () => {
  const h = 'mx.cloudflare.net; dkim=pass header.d=bridgit.io header.s=zmail header.b=abc; spf=pass';
  assert.ok(isAuthenticatedFrom([h], 'bridgit.io'));
});

test('auth: DMARC pass accepted, in ARC header', () => {
  assert.ok(isAuthenticatedFrom([null, 'i=1; mx.cloudflare.net; dkim=none; dmarc=pass header.from=bridgit.io policy.dmarc=none'], 'bridgit.io'));
});

test('auth: DKIM pass for another domain rejected', () => {
  assert.equal(isAuthenticatedFrom(['x; dkim=pass header.d=evilbridgit.io'], 'bridgit.io'), false);
  assert.equal(isAuthenticatedFrom(['x; dkim=pass header.d=bridgit.io.evil.com'], 'bridgit.io'), false);
  assert.equal(isAuthenticatedFrom(['x; dkim=fail header.d=bridgit.io; dmarc=fail header.from=bridgit.io'], 'bridgit.io'), false);
  assert.equal(isAuthenticatedFrom([], 'bridgit.io'), false);
});

test('splitReply: Gmail style "On ... wrote:"', () => {
  const t = 'Post #2, hold #3.\r\n\r\nOn Tue, Dec 1, 2026 at 12:31 PM Claude <substack@reply.shiftshapr.com> wrote:\r\n> HELD FOR YOU\r\n> 1. Marco';
  const { reply, quoted } = splitReply(t);
  assert.equal(reply, 'Post #2, hold #3.');
  assert.match(quoted, /HELD FOR YOU/);
});

test('splitReply: wrapped "On ..." line', () => {
  const t = 'Go ahead with all of them\n\nOn Tue, Dec 1, 2026 at 12:31 PM Claude (Substack)\n<substack@reply.shiftshapr.com> wrote:\n> body';
  assert.equal(splitReply(t).reply, 'Go ahead with all of them');
});

test('splitReply: Zoho style "---- On ... wrote ----"', () => {
  const t = 'Reword #1 to be shorter.\n\n---- On Tue, 01 Dec 2026 12:31:07 -0800 Claude (Substack) <substack@reply.shiftshapr.com> wrote ---\n\nMidday check';
  const { reply, quoted } = splitReply(t);
  assert.equal(reply, 'Reword #1 to be shorter.');
  assert.match(quoted, /Midday check/);
});

test('splitReply: no quote at all', () => {
  assert.deepEqual(splitReply('just this'), { reply: 'just this', quoted: '' });
});

test('buildFireText stays under the API limit', () => {
  const text = buildFireText({ from: 'daveed@bridgit.io', subject: 'Re: x', reply: 'ok', quoted: 'q'.repeat(200000) });
  assert.ok(text.length <= FIRE_TEXT_LIMIT, String(text.length));
  assert.match(text, /=== REPLY \(what Daveed wrote\) ===\nok\n/);
  assert.match(text, /\[\.\.\.truncated\]$/);
});

test('buildMime: headers, threading and UTF-8 body', () => {
  const raw = buildMime({
    fromName: 'Claude (Substack)', from: 'substack@reply.shiftshapr.com', to: 'daveed@bridgit.io',
    replyTo: 'substack@reply.shiftshapr.com', subject: 'Substack replies: 2026-12-01 – midday',
    text: 'Héllo', messageId: '<a@reply.shiftshapr.com>', inReplyTo: '<b@bridgit.io>', date: new Date(0),
  });
  assert.match(raw, /^From: Claude \(Substack\) <substack@reply\.shiftshapr\.com>\r\n/);
  assert.match(raw, /\r\nReply-To: <substack@reply\.shiftshapr\.com>\r\n/);
  assert.match(raw, /\r\nSubject: =\?UTF-8\?B\?/);
  assert.match(raw, /\r\nIn-Reply-To: <b@bridgit\.io>\r\nReferences: <b@bridgit\.io>\r\n/);
  const body = raw.split('\r\n\r\n')[1].replace(/\r\n/g, '');
  assert.equal(new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0))), 'Héllo');
});

test('safeEqual', () => {
  assert.ok(safeEqual('abc', 'abc'));
  assert.equal(safeEqual('abc', 'abd'), false);
  assert.equal(safeEqual('', ''), false);
  assert.equal(safeEqual('abc', undefined), false);
});
