// Substack mail relay (Cloudflare Worker).
//
// fetch  POST /send   Scheduled tasks send their summary email through here, so it arrives at
//                     OWNER_ADDRESS from RELAY_ADDRESS with Reply-To RELAY_ADDRESS.
// email  (inbound)    A reply to RELAY_ADDRESS from OWNER_ADDRESS, authenticated by DKIM/DMARC,
//                     starts the "Substack reply" scheduled task through its API, with the reply text.
//
// Secrets: SEND_TOKEN (callers of /send), ROUTINE_TOKEN (the task's API token).
// Vars: OWNER_ADDRESS, RELAY_ADDRESS, RELAY_NAME, ROUTINE_ID, OWNER_DOMAIN,
//       FALLBACK_FORWARD (verified Email Routing destination used when the task can't be fired).

import { EmailMessage } from 'cloudflare:email';
import PostalMime from 'postal-mime';
import {
  bareAddress, buildFireText, buildMime, isAuthenticatedFrom, safeEqual, splitReply,
} from './lib.js';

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

  // Without a task token, hand the reply to the mailbox the hourly task reads.
  if (!env.ROUTINE_TOKEN) {
    if (env.FALLBACK_FORWARD) {
      await message.forward(env.FALLBACK_FORWARD, new Headers({ 'X-Substack-Relay': 'reply' }));
      console.log('forwarded to fallback mailbox');
    } else {
      message.setReject('Claude is not connected to this address yet.');
    }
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
    if (env.FALLBACK_FORWARD) {
      await message.forward(env.FALLBACK_FORWARD, new Headers({ 'X-Substack-Relay': 'reply' }));
      console.log('forwarded to fallback mailbox');
      return;
    }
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
    if (request.method === 'GET' && url.pathname === '/health') return json({ ok: true });
    return json({ error: 'not found' }, 404);
  },
  async email(message, env) {
    await handleInbound(message, env);
  },
};
