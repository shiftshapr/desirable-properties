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

test('no task token: reply is forwarded to the fallback mailbox, nothing fires', async () => {
  const calls = mockFetch();
  const msg = inbound();
  msg.forwarded = null;
  msg.forward = async (to, headers) => { msg.forwarded = { to, relay: headers.get('x-substack-relay') }; };
  await worker.email(msg, { ...env, ROUTINE_TOKEN: '', FALLBACK_FORWARD: 'daveroom@gmail.com' });
  assert.equal(calls.length, 0);
  assert.equal(msg.rejected, null);
  assert.deepEqual(msg.forwarded, { to: 'daveroom@gmail.com', relay: 'reply' });
});

test('fire failure with a fallback forwards instead of bouncing', async () => {
  mockFetch(500);
  const msg = inbound();
  msg.forward = async (to) => { msg.forwardedTo = to; };
  await worker.email(msg, { ...env, FALLBACK_FORWARD: 'daveroom@gmail.com' });
  assert.equal(msg.rejected, null);
  assert.equal(msg.forwardedTo, 'daveroom@gmail.com');
});

test('spoofed sender is rejected before any fallback forward', async () => {
  const msg = inbound({ from: 'stranger@example.com' });
  msg.forward = async () => { throw new Error('must not forward'); };
  await worker.email(msg, { ...env, ROUTINE_TOKEN: '', FALLBACK_FORWARD: 'daveroom@gmail.com' });
  assert.ok(msg.rejected);
});
