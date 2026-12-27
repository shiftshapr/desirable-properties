'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'owner-replies-'));
process.env.OWNER_REPLIES_DIR = tmp;
process.env.OWNER_MAIL_SENT_DIR = path.join(tmp, 'sent');
const { processOne, fetchQueue, originalSection, pruneSent } = require('../owner-replies.js');
const { sendOwnerMail, findSent } = require('../owner-mail.js');
for (const d of ['queue', 'done', 'failed', 'logs']) fs.mkdirSync(path.join(tmp, d), { recursive: true });

function queued(name, extra = {}) {
  const f = path.join(tmp, 'queue', name);
  fs.writeFileSync(f, JSON.stringify({ id: 'job:1:x', message_id: '<r@bridgit.io>', subject: 'Re: Reminder: pad votes cleanups (needs your yes)', reply: 'yes, do the pad votes cleanups', text: 'REPLY', ...extra }));
  return f;
}

test('a reply is acked, run through Claude, and the report is emailed in the same thread', async () => {
  const sent = [];
  const f = queued('a.json');
  const out = await processOne(f, { sendOwnerMail: async (m) => { sent.push(m); return { ok: true }; }, runClaude: () => ({ ok: true, report: 'Opened PR 1.' }) });
  assert.equal(out, 'done');
  assert.equal(sent.length, 2);
  assert.match(sent[0].text, /working on it/);
  assert.equal(sent[1].text, 'Opened PR 1.');
  assert.ok(sent.every((m) => m.inReplyTo === '<r@bridgit.io>' && m.subject === 'Re: Reminder: pad votes cleanups (needs your yes)'));
  assert.ok(fs.existsSync(path.join(tmp, 'done', 'a.json')));
});

test('a failed run retries once, then emails a failure and stops', async () => {
  const sent = [];
  const f = queued('b.json');
  const deps = { sendOwnerMail: async (m) => { sent.push(m); return { ok: true }; }, runClaude: () => ({ ok: false, status: 1, logFile: 'L' }) };
  assert.equal(await processOne(f, deps), 'retry');
  assert.equal(sent.length, 1); // ack only
  assert.equal(await processOne(f, deps), 'failed');
  assert.equal(sent.length, 2); // no second ack
  assert.match(sent[1].text, /could not finish/);
  assert.ok(fs.existsSync(path.join(tmp, 'failed', 'b.json')));
});

test('an empty reply runs nothing and says so', async () => {
  const sent = [];
  let ran = false;
  const out = await processOne(queued('c.json', { reply: '  ' }), { sendOwnerMail: async (m) => { sent.push(m); return { ok: true }; }, runClaude: () => { ran = true; } });
  assert.equal(out, 'empty');
  assert.equal(ran, false);
  assert.match(sent[0].text, /empty/);
});

test('fetchQueue saves items locally and deletes them from the relay', async () => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push([init.method || 'GET', url]);
    if (!init.method) return new Response(JSON.stringify({ items: [{ id: 'job:9:z', subject: 'Re: x', reply: 'yes', text: 't' }] }));
    return new Response('{"ok":true}');
  };
  assert.equal(await fetchQueue({ token: 't', fetchImpl }), 1);
  assert.ok(fs.existsSync(path.join(tmp, 'queue', 'job_9_z.json')));
  assert.equal(calls[1][0], 'DELETE');
  assert.match(calls[1][1], /jobs\/inbox\?id=job%3A9%3Az$/);
});

test('sendOwnerMail uses the relay, adds the reply footer, and falls back to Resend with Reply-To', async () => {
  let body;
  const ok = await sendOwnerMail({ subject: 'S', text: 'T' }, { token: 'k', fetchImpl: async (u, i) => { body = JSON.parse(i.body); return new Response('{"message_id":"<m@x>"}'); } });
  assert.equal(ok.via, 'relay');
  assert.match(body.text, /Reply to this email with instructions/);
  let resent;
  const fb = await sendOwnerMail({ subject: 'S', text: 'T' }, { token: 'k', fetchImpl: async () => new Response('{}', { status: 503 }), resend: async (m) => { resent = m; return { ok: true, via: 'resend' }; } });
  assert.equal(fb.via, 'resend');
  assert.equal(fb.relay_error, 'relay_503');
  assert.match(resent.text, /Reply to this email/);
});

test('a relay send is saved by Message-ID, and a reply finds it through In-Reply-To', async () => {
  const r = await sendOwnerMail({ subject: 'Merged #20', text: 'I merged it. Reply yes to build the lookup.' }, { token: 'k', fetchImpl: async () => new Response('{"message_id":"<abc-1@reply.shiftshapr.com>"}') });
  assert.equal(r.ok, true);
  const saved = findSent('<abc-1@reply.shiftshapr.com>');
  assert.equal(saved.subject, 'Merged #20');
  assert.match(saved.text, /build the lookup/);
  const section = originalSection({ in_reply_to: '<abc-1@reply.shiftshapr.com>' });
  assert.match(section, /ORIGINAL JOB EMAIL/);
  assert.match(section, /Subject: Merged #20/);
  assert.match(section, /build the lookup/);
});

test('a forward or unknown In-Reply-To adds nothing, and bad ids never touch the disk', () => {
  assert.equal(originalSection({ in_reply_to: '<someone-else@gmail.com>' }), '');
  assert.equal(originalSection({}), '');
  assert.equal(findSent('../../etc/passwd'), null);
});

test('a Resend fallback is not saved', async () => {
  const before = fs.readdirSync(path.join(tmp, 'sent')).length;
  await sendOwnerMail({ subject: 'S', text: 'T' }, { token: 'k', fetchImpl: async () => new Response('{}', { status: 503 }), resend: async () => ({ ok: true, via: 'resend', message_id: 'resend-id' }) });
  assert.equal(fs.readdirSync(path.join(tmp, 'sent')).length, before);
});

test('pruneSent drops saved mails older than 180 days only', () => {
  const dir = path.join(tmp, 'sent');
  const old = path.join(dir, 'old.json');
  fs.writeFileSync(old, '{}');
  const t = (Date.now() - 200 * 864e5) / 1000;
  fs.utimesSync(old, t, t);
  assert.equal(pruneSent(dir), 1);
  assert.ok(!fs.existsSync(old));
  assert.ok(findSent('<abc-1@reply.shiftshapr.com>'));
});
