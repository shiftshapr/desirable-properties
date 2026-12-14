// Substack mail relay (Cloudflare Worker).
//
// fetch  POST /send   Scheduled tasks send their summary email through here, so it arrives at
//                     OWNER_ADDRESS from RELAY_ADDRESS with Reply-To RELAY_ADDRESS.
// email  (inbound)    A reply to RELAY_ADDRESS from OWNER_ADDRESS, authenticated by DKIM/DMARC,
//                     starts the "Substack reply" scheduled task through its API, with the reply text.
//
// Secrets: SEND_TOKEN (callers of /send), ROUTINE_TOKEN (the task's API token).
// Vars: OWNER_ADDRESS, RELAY_ADDRESS, RELAY_NAME, ROUTINE_ID, OWNER_DOMAIN,
// KV INBOX: replies waiting for the hourly task when the task can't be fired.
//
// Job mail (owner reminders, "needs your yes" emails from box jobs):
// fetch  POST /jobs/send       box jobs send owner mail here; it arrives from JOBS_ADDRESS with Reply-To JOBS_ADDRESS.
// email  to JOBS_ADDRESS        an authenticated reply from the owner is queued in KV INBOX under "job:".
// fetch  GET/DELETE /jobs/inbox the box2 owner-replies job reads the queue, acts, and deletes.
// Auth: var JOBS_TOKEN_SHA256 (hash of the boxes' token) or secret JOBS_TOKEN. Vars JOBS_ADDRESS, JOBS_NAME.
//
// Ops (box2 DP jobs for cloud threads):
// fetch  /ops/*   bearer SEND_TOKEN; forwarded to the box2 dp-ops-agent through its Cloudflare Tunnel (var OPS_ORIGIN),
//                 with the Access service token (secrets OPS_ACCESS_ID, OPS_ACCESS_SECRET) and OPS_AGENT_TOKEN.
//                 GET and POST only; the agent itself allowlists what can be read or run.

import { EmailMessage } from 'cloudflare:email';
import PostalMime from 'postal-mime';
import {
  bareAddress, buildFireText, buildMime, isAuthenticatedFrom, safeEqual, splitReply,
} from './lib.js';

async function handleOps(request, env, url) {
  if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
  if (!env.OPS_ORIGIN || !env.OPS_AGENT_TOKEN) return json({ error: 'ops route not configured' }, 503);
  if (request.method !== 'GET' && request.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  const target = new URL(url.pathname.replace(/^\/ops/, '') || '/', env.OPS_ORIGIN);
  target.search = url.search;
  const headers = { authorization: `Bearer ${env.OPS_AGENT_TOKEN}` };
  if (env.OPS_ACCESS_ID) headers['cf-access-client-id'] = env.OPS_ACCESS_ID;
  if (env.OPS_ACCESS_SECRET) headers['cf-access-client-secret'] = env.OPS_ACCESS_SECRET;
  const res = await fetch(target.toString(), { method: request.method, headers, redirect: 'manual' });
  return new Response(res.body, { status: res.status, headers: { 'content-type': res.headers.get('content-type') || 'application/json' } });
}

const FIRE_URL = (id) => `https://api.anthropic.com/v1/claude_code/routines/${id}/fire`;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

async function handleSend(request, env) {
  const auth = request.headers.get('authorization') || '';
  if (!safeEqual(auth.replace(/^Bearer\s+/i, ''), env.SEND_TOKEN)) return json({ error: 'unauthorized' }, 401);
  let payload;
  try { payload = await request.json(); } catch { return json({ error: 'body must be JSON' }, 400); }
  const { subject, text, in_reply_to: inReplyTo } = payload || {};
  if (!subject || !text) return json({ error: 'subject and text are required' }, 400);
  if (inReplyTo && !/^<[^<>\s]+@[^<>\s]+>$/.test(inReplyTo)) return json({ error: 'in_reply_to must look like <id@host>' }, 400);

  const domain = env.RELAY_ADDRESS.split('@')[1];
  const messageId = `<${crypto.randomUUID()}@${domain}>`;
  const raw = buildMime({
    fromName: env.RELAY_NAME || 'Claude (Substack)',
    from: env.RELAY_ADDRESS,
    to: env.OWNER_ADDRESS, // the only recipient this Worker ever sends to
    replyTo: env.RELAY_ADDRESS,
    subject: String(subject).slice(0, 300),
    text: String(text),
    messageId,
    inReplyTo,
  });
  await env.OUTBOX.send(new EmailMessage(env.RELAY_ADDRESS, env.OWNER_ADDRESS, raw));
  return json({ ok: true, message_id: messageId });
}

async function queueReply(env, messageId, text, prefix = 'reply', extra = {}) {
  const key = `${prefix}:${Date.now()}:${crypto.randomUUID()}`;
  await env.INBOX.put(key, JSON.stringify({ message_id: messageId || '', text, received_at: new Date().toISOString(), ...extra }),
    { expirationTtl: 60 * 60 * 24 * 14 });
  console.log('queued', key);
}

function authorized(request, env, secret = env.SEND_TOKEN) {
  const auth = request.headers.get('authorization') || '';
  return safeEqual(auth.replace(/^Bearer\s+/i, ''), secret);
}

/**
 * Box jobs authenticate with a token that never leaves the boxes: the Worker holds only its SHA-256
 * (var JOBS_TOKEN_SHA256, hex). JOBS_TOKEN (the plain token as a secret) also works.
 */
async function jobsAuthorized(request, env) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return false;
  if (env.JOBS_TOKEN && safeEqual(token, env.JOBS_TOKEN)) return true;
  if (!env.JOBS_TOKEN_SHA256) return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return safeEqual(hex, String(env.JOBS_TOKEN_SHA256).toLowerCase());
}

async function handleJobsSend(request, env) {
  if (!(await jobsAuthorized(request, env))) return json({ error: 'unauthorized' }, 401);
  let payload;
  try { payload = await request.json(); } catch { return json({ error: 'body must be JSON' }, 400); }
  const { subject, text, in_reply_to: inReplyTo } = payload || {};
  if (!subject || !text) return json({ error: 'subject and text are required' }, 400);
  if (inReplyTo && !/^<[^<>\s]+@[^<>\s]+>$/.test(inReplyTo)) return json({ error: 'in_reply_to must look like <id@host>' }, 400);
  const domain = env.JOBS_ADDRESS.split('@')[1];
  const messageId = `<${crypto.randomUUID()}@${domain}>`;
  const raw = buildMime({
    fromName: env.JOBS_NAME || 'Claude', from: env.JOBS_ADDRESS, to: env.OWNER_ADDRESS,
    replyTo: env.JOBS_ADDRESS, subject: String(subject).slice(0, 300), text: String(text), messageId, inReplyTo,
  });
  await env.OUTBOX.send(new EmailMessage(env.JOBS_ADDRESS, env.OWNER_ADDRESS, raw));
  return json({ ok: true, message_id: messageId });
}

async function handleInbox(request, env, url, prefix = 'reply') {
  const ok = prefix === 'job' ? await jobsAuthorized(request, env) : authorized(request, env);
  if (!ok) return json({ error: 'unauthorized' }, 401);
  if (request.method === 'GET') {
    const { keys } = await env.INBOX.list({ prefix: `${prefix}:` });
    const items = [];
    for (const k of keys) {
      const v = await env.INBOX.get(k.name);
      if (v) items.push({ id: k.name, ...JSON.parse(v) });
    }
    return json({ items });
  }
  if (request.method === 'DELETE') {
    const id = url.searchParams.get('id') || '';
    if (!id.startsWith(`${prefix}:`)) return json({ error: 'id required' }, 400);
    await env.INBOX.delete(id);
    return json({ ok: true });
  }
  return json({ error: 'method not allowed' }, 405);
}

/** A new summary (not a reply): "Substack replies: ...", "Substack weekly review: ...", etc. */
export function isSummary(subject) {
  const s = String(subject || '').trim();
  return /^Substack\b/i.test(s) && !/^(re|aw|fwd?|fw)\s*:/i.test(s);
}

async function handleInbound(message, env) {
  const from = bareAddress(message.from);
  if (from !== env.OWNER_ADDRESS.toLowerCase()) {
    message.setReject('This address only accepts replies from its owner.');
    return;
  }
  const authHeaders = [
    ...String(message.headers.get('authentication-results') || '').split(/\n(?=\S)/),
    message.headers.get('arc-authentication-results'),
  ];
  if (!isAuthenticatedFrom(authHeaders, env.OWNER_DOMAIN)) {
    console.log('rejected: not DKIM/DMARC authenticated', JSON.stringify(authHeaders));
    message.setReject('Message failed sender authentication.');
    return;
  }

  const parsed = await PostalMime.parse(message.raw);
  const plain = parsed.text || (parsed.html || '').replace(/<[^>]+>/g, ' ');

  // A reply to a job email (reminders, "needs your yes"): queue it for the box2 owner-replies job.
  if (env.JOBS_ADDRESS && bareAddress(message.to) === env.JOBS_ADDRESS.toLowerCase()) {
    const { reply, quoted } = splitReply(plain);
    const text = buildFireText({
      kind: 'a job email (reminder or "needs your yes")', quotedLabel: 'QUOTED ORIGINAL', from, date: parsed.date, subject: parsed.subject,
      messageId: parsed.messageId, inReplyTo: parsed.inReplyTo, reply, quoted,
    });
    await queueReply(env, parsed.messageId, text, 'job', {
      subject: parsed.subject || '', in_reply_to: parsed.inReplyTo || '', reply,
    });
    return;
  }

  // A summary the routine sent from Zoho to this address: re-send it to the owner
  // from the relay, so the owner's reply comes back here.
  if (isSummary(parsed.subject)) {
    const domain = env.RELAY_ADDRESS.split('@')[1];
    const raw = buildMime({
      fromName: env.RELAY_NAME || 'Claude (Substack)', from: env.RELAY_ADDRESS, to: env.OWNER_ADDRESS,
      replyTo: env.RELAY_ADDRESS, subject: String(parsed.subject).slice(0, 300), text: plain,
      messageId: `<${crypto.randomUUID()}@${domain}>`,
    });
    await env.OUTBOX.send(new EmailMessage(env.RELAY_ADDRESS, env.OWNER_ADDRESS, raw));
    console.log('summary relayed');
    return;
  }

  const { reply, quoted } = splitReply(plain);
  const text = buildFireText({
    from,
    date: parsed.date,
    subject: parsed.subject,
    messageId: parsed.messageId,
    inReplyTo: parsed.inReplyTo,
    reply,
    quoted,
  });

  // Without a task token, queue the reply for the hourly task (GET /inbox).
  if (!env.ROUTINE_TOKEN) {
    if (!env.INBOX) { message.setReject("Claude is not connected to this address yet."); return; }
    await queueReply(env, parsed.messageId, text);
    return;
  }

  const res = await fetch(FIRE_URL(env.ROUTINE_ID), {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.ROUTINE_TOKEN}`,
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'experimental-cc-routine-2026-04-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    console.log('fire failed', res.status, detail);
    if (env.INBOX) { await queueReply(env, parsed.messageId, text); return; }
    // A bounce tells Daveed the reply did not reach Claude, instead of silence.
    message.setReject(`Could not start Claude (HTTP ${res.status}). Please try again later.`);
    return;
  }
  const out = await res.json().catch(() => ({}));
  console.log('fired', out.claude_code_session_id || '');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/send') return handleSend(request, env);
    if (url.pathname === '/inbox') return handleInbox(request, env, url);
    if (request.method === 'POST' && url.pathname === '/jobs/send') return handleJobsSend(request, env);
    if (url.pathname === '/jobs/inbox') return handleInbox(request, env, url, 'job');
    if (request.method === 'GET' && url.pathname === '/health') return json({ ok: true });
    if (url.pathname === '/ops' || url.pathname.startsWith('/ops/')) return handleOps(request, env, url);
    return json({ error: 'not found' }, 404);
  },
  async email(message, env) {
    await handleInbound(message, env);
  },
};
