import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const env = {
  OWNER_ADDRESS: 'daveed@bridgit.io', OWNER_DOMAIN: 'bridgit.io', RELAY_ADDRESS: 'substack@reply.shiftshapr.com',
  RELAY_NAME: 'Claude (Substack)', ROUTINE_ID: 'trig_TEST', ROUTINE_TOKEN: 'sk-ant-oat01-test', SEND_TOKEN: 'send-secret',
};

function inbound({ from = 'daveed@bridgit.io', auth = 'mx.cloudflare.net; dkim=pass header.d=bridgit.io header.s=zmail; spf=pass' } = {}) {
  const raw = [
    `From: Daveed <${from}>`, 'To: substack@reply.shiftshapr.com', 'Subject: Re: Substack replies (midday): 2026-12-01',
    'Message-ID: <r1@bridgit.io>', 'In-Reply-To: <s1@reply.shiftshapr.com>', 'Content-Type: text/plain; charset=UTF-8', '',
    'Post #2 now.', '', '---- On Tue, 01 Dec 2026 Claude (Substack) <substack@reply.shiftshapr.com> wrote ---', 'HELD FOR YOU', '',
  ].join('\r\n');
  const msg = {
    from, to: 'substack@reply.shiftshapr.com', rejected: null,
    headers: new Headers({ 'authentication-results': auth }),
    raw: new Response(raw).body,
    setReject(r) { this.rejected = r; },
  };
  return msg;
}

function mockFetch(status = 200) {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify({ claude_code_session_id: 'session_x' }), { status }); };
  return calls;
}

test('inbound reply from owner fires the task with the stripped reply', async () => {
  const calls = mockFetch();
  const msg = inbound();
  await worker.email(msg, env);
  assert.equal(msg.rejected, null);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.anthropic.com/v1/claude_code/routines/trig_TEST/fire');
  assert.equal(calls[0].init.headers.authorization, 'Bearer sk-ant-oat01-test');
  const { text } = JSON.parse(calls[0].init.body);
  assert.match(text, /=== REPLY \(what Daveed wrote\) ===\nPost #2 now\.\n/);
  assert.match(text, /Message-ID: <r1@bridgit\.io>/);
  assert.match(text, /QUOTED SUMMARY[\s\S]*HELD FOR YOU/);
});

test('inbound from someone else is rejected and nothing fires', async () => {
  const calls = mockFetch();
  const msg = inbound({ from: 'stranger@example.com' });
  await worker.email(msg, env);
  assert.ok(msg.rejected);
  assert.equal(calls.length, 0);
});

test('spoofed owner address without DKIM is rejected', async () => {
  const calls = mockFetch();
  const msg = inbound({ auth: 'mx.cloudflare.net; dkim=none; spf=fail; dmarc=fail header.from=bridgit.io' });
  await worker.email(msg, env);
  assert.ok(msg.rejected);
  assert.equal(calls.length, 0);
});

test('fire failure bounces so Daveed knows', async () => {
  mockFetch(503);
  const msg = inbound();
  await worker.email(msg, env);
  assert.match(msg.rejected, /HTTP 503/);
});

test('/send requires the token and sends only to the owner with Reply-To set', async () => {
  const sent = [];
  const e = { ...env, OUTBOX: { send: async (m) => sent.push(m) } };
  const bad = await worker.fetch(new Request('https://relay/send', { method: 'POST', body: '{}' }), e);
  assert.equal(bad.status, 401);
  const ok = await worker.fetch(new Request('https://relay/send', {
    method: 'POST', headers: { authorization: 'Bearer send-secret' },
    body: JSON.stringify({ subject: 'Substack replies: 2026-12-01', text: 'hello', to: 'someone@else.com' }),
  }), e);
  assert.equal(ok.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'daveed@bridgit.io');
  assert.match(sent[0].raw, /\r\nReply-To: <substack@reply\.shiftshapr\.com>\r\n/);
  assert.match((await ok.json()).message_id, /^<.+@reply\.shiftshapr\.com>$/);
});

function kv() {
  const m = new Map();
  return { m, put: async (k, v) => m.set(k, v), get: async (k) => m.get(k) ?? null,
    delete: async (k) => m.delete(k), list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
}

test('no task token: reply is queued in KV, nothing fires, nothing forwarded', async () => {
  const calls = mockFetch();
  const INBOX = kv();
  const msg = inbound();
  msg.forward = async () => { throw new Error('must not forward'); };
  await worker.email(msg, { ...env, ROUTINE_TOKEN: '', INBOX });
  assert.equal(calls.length, 0);
  assert.equal(msg.rejected, null);
  assert.equal(INBOX.m.size, 1);
  const item = JSON.parse([...INBOX.m.values()][0]);
  assert.equal(item.message_id, '<r1@bridgit.io>');
  assert.match(item.text, /Post #2 now\./);
});

test('fire failure queues instead of bouncing', async () => {
  mockFetch(500);
  const INBOX = kv();
  const msg = inbound();
  await worker.email(msg, { ...env, INBOX });
  assert.equal(msg.rejected, null);
  assert.equal(INBOX.m.size, 1);
});

test('spoofed sender is rejected and not queued', async () => {
  const INBOX = kv();
  const msg = inbound({ from: 'stranger@example.com' });
  await worker.email(msg, { ...env, ROUTINE_TOKEN: '', INBOX });
  assert.ok(msg.rejected);
  assert.equal(INBOX.m.size, 0);
});

test('/inbox needs the token, lists and deletes', async () => {
  const INBOX = kv();
  await INBOX.put('reply:1:a', JSON.stringify({ message_id: '<x@y>', text: 't' }));
  const e = { ...env, INBOX };
  assert.equal((await worker.fetch(new Request('https://relay/inbox'), e)).status, 401);
  const h = { authorization: 'Bearer send-secret' };
  const list = await (await worker.fetch(new Request('https://relay/inbox', { headers: h }), e)).json();
  assert.deepEqual(list.items.map((i) => i.id), ['reply:1:a']);
  const del = await worker.fetch(new Request('https://relay/inbox?id=reply:1:a', { method: 'DELETE', headers: h }), e);
  assert.equal(del.status, 200);
  assert.equal(INBOX.m.size, 0);
});

test('summary sent from Zoho to the relay is re-sent to the owner with Reply-To the relay', async () => {
  const calls = mockFetch();
  const sent = [];
  const raw = ['From: Daveed <daveed@bridgit.io>', 'To: substack@reply.shiftshapr.com', 'Subject: Substack replies (midday): 2026-12-05',
    'Message-ID: <z1@bridgit.io>', 'Content-Type: text/plain; charset=UTF-8', '', 'NEEDS YOU', '1. Marco', ''].join('\r\n');
  const msg = { from: 'daveed@bridgit.io', rejected: null, headers: new Headers({ 'authentication-results': 'mx; dkim=pass header.d=bridgit.io' }),
    raw: new Response(raw).body, setReject(r) { this.rejected = r; } };
  await worker.email(msg, { ...env, OUTBOX: { send: async (m) => sent.push(m) } });
  assert.equal(calls.length, 0);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'daveed@bridgit.io');
  assert.match(sent[0].raw, /\r\nReply-To: <substack@reply\.shiftshapr\.com>\r\n/);
  assert.match(sent[0].raw, /Subject: Substack replies \(midday\): 2026-12-05/);
});

test('a reply ("Re: Substack ...") is not treated as a summary', async () => {
  const { isSummary } = await import('../src/index.js');
  assert.equal(isSummary('Re: Substack replies: 2026-12-05'), false);
  assert.equal(isSummary('Substack weekly review: week of 2026-11-28'), true);
});

function jobsInbound({ from = 'daveed@bridgit.io', auth = 'mx.cloudflare.net; dkim=pass header.d=bridgit.io header.s=zmail; spf=pass' } = {}) {
  const raw = [
    `From: Daveed <${from}>`, 'To: claude@reply.shiftshapr.com', 'Subject: Re: Reminder: pad votes cleanups (needs your yes)',
    'Message-ID: <j1@bridgit.io>', 'In-Reply-To: <rem1@reply.shiftshapr.com>', 'Content-Type: text/plain; charset=UTF-8', '',
    'yes, do the pad votes cleanups', '', 'On Wed, 9 Dec 2026 Claude (jobs) <claude@reply.shiftshapr.com> wrote:', '> Each needs your yes', '',
  ].join('\r\n');
  return {
    from, to: 'claude@reply.shiftshapr.com', rejected: null,
    headers: new Headers({ 'authentication-results': auth }),
    raw: new Response(raw).body,
    setReject(r) { this.rejected = r; },
  };
}

function memKV() {
  const m = new Map();
  return {
    m,
    async put(k, v) { m.set(k, v); },
    async get(k) { return m.get(k) ?? null; },
    async delete(k) { m.delete(k); },
    async list({ prefix }) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }; },
  };
}

const jobsEnv = (extra = {}) => ({ ...env, JOBS_ADDRESS: 'claude@reply.shiftshapr.com', JOBS_NAME: 'Claude (jobs)', JOBS_TOKEN: 'jobs-secret', INBOX: memKV(), ...extra });

test('reply to a job email is queued under job:, never fires the Substack task', async () => {
  const calls = mockFetch();
  const e = jobsEnv();
  const msg = jobsInbound();
  await worker.email(msg, e);
  assert.equal(msg.rejected, null);
  assert.equal(calls.length, 0);
  const keys = [...e.INBOX.m.keys()];
  assert.equal(keys.length, 1);
  assert.match(keys[0], /^job:/);
  const item = JSON.parse(e.INBOX.m.get(keys[0]));
  assert.equal(item.reply, 'yes, do the pad votes cleanups');
  assert.equal(item.in_reply_to, '<rem1@reply.shiftshapr.com>');
  assert.match(item.text, /reply to a job email/);
  assert.match(item.text, /QUOTED ORIGINAL[\s\S]*Each needs your yes/);
});

test('job replies from strangers or without DKIM are rejected', async () => {
  const e = jobsEnv();
  const a = jobsInbound({ from: 'stranger@example.com' });
  await worker.email(a, e);
  assert.ok(a.rejected);
  const b = jobsInbound({ auth: 'mx.cloudflare.net; dkim=none; dmarc=fail header.from=bridgit.io' });
  await worker.email(b, e);
  assert.ok(b.rejected);
  assert.equal(e.INBOX.m.size, 0);
});

test('/jobs/inbox needs JOBS_TOKEN (not SEND_TOKEN) and only sees job: items', async () => {
  const e = jobsEnv();
  await e.INBOX.put('reply:1:a', JSON.stringify({ text: 'substack' }));
  await e.INBOX.put('job:1:b', JSON.stringify({ text: 'job' }));
  const noAuth = await worker.fetch(new Request('https://relay/jobs/inbox', { headers: { authorization: 'Bearer send-secret' } }), e);
  assert.equal(noAuth.status, 401);
  const r = await worker.fetch(new Request('https://relay/jobs/inbox', { headers: { authorization: 'Bearer jobs-secret' } }), e);
  const { items } = await r.json();
  assert.deepEqual(items.map((i) => i.id), ['job:1:b']);
  const badDel = await worker.fetch(new Request('https://relay/jobs/inbox?id=reply:1:a', { method: 'DELETE', headers: { authorization: 'Bearer jobs-secret' } }), e);
  assert.equal(badDel.status, 400);
  const del = await worker.fetch(new Request('https://relay/jobs/inbox?id=job:1:b', { method: 'DELETE', headers: { authorization: 'Bearer jobs-secret' } }), e);
  assert.equal(del.status, 200);
  assert.equal(e.INBOX.m.has('job:1:b'), false);
  assert.equal(e.INBOX.m.has('reply:1:a'), true);
});

test('/jobs/send sends from and Reply-To the jobs address, only to the owner', async () => {
  const sent = [];
  const e = jobsEnv({ OUTBOX: { send: async (m) => sent.push(m) } });
  const bad = await worker.fetch(new Request('https://relay/jobs/send', { method: 'POST', headers: { authorization: 'Bearer send-secret' }, body: '{}' }), e);
  assert.equal(bad.status, 401);
  const ok = await worker.fetch(new Request('https://relay/jobs/send', {
    method: 'POST', headers: { authorization: 'Bearer jobs-secret' },
    body: JSON.stringify({ subject: 'Reminder: x (needs your yes)', text: 'hi', to: 'else@x.com' }),
  }), e);
  assert.equal(ok.status, 200);
  assert.equal(sent[0].to, 'daveed@bridgit.io');
  assert.match(sent[0].raw, /^From: Claude \(jobs\) <claude@reply\.shiftshapr\.com>\r\n/);
  assert.match(sent[0].raw, /\r\nReply-To: <claude@reply\.shiftshapr\.com>\r\n/);
});

test('/jobs/inbox accepts a token whose SHA-256 matches JOBS_TOKEN_SHA256', async () => {
  const { createHash } = await import('node:crypto');
  const e = jobsEnv({ JOBS_TOKEN: undefined, JOBS_TOKEN_SHA256: createHash('sha256').update('box-token').digest('hex') });
  const ok = await worker.fetch(new Request('https://relay/jobs/inbox', { headers: { authorization: 'Bearer box-token' } }), e);
  assert.equal(ok.status, 200);
  const bad = await worker.fetch(new Request('https://relay/jobs/inbox', { headers: { authorization: 'Bearer other' } }), e);
  assert.equal(bad.status, 401);
});
