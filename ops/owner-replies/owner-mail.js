'use strict';
/**
 * Owner mail for box jobs (box1 and box2): one email to daveed@bridgit.io that he can REPLY to.
 *
 * Sends through the mail relay (POST https://relay.shiftshapr.com/jobs/send), so the mail comes from and has
 * Reply-To claude@reply.shiftshapr.com. A reply goes back to the relay, is queued, and box2's owner-replies job
 * acts on it. If the relay is down, it falls back to Canopi's Resend sender with a Reply-To header, so the mail
 * still arrives and replies still reach the relay.
 *
 * Token: JOBS_TOKEN in ~/.config/owner-replies/env (600). Never printed.
 *
 * Every mail the relay sends is saved to ~/owner-replies/sent/ keyed by its Message-ID, so when Daveed replies
 * without the quoted text, owner-replies.js finds the original through the reply's In-Reply-To header.
 * (Resend fallback mails are not saved: Resend returns its own id, not the Message-ID.)
 *
 *   const { sendOwnerMail } = require('/home/ubuntu/owner-replies/owner-mail.js');
 *   await sendOwnerMail({ subject, text, inReplyTo })  ->  { ok, via, message_id?, error? }
 */
const fs = require('fs');
const path = require('path');
const os = require('os');

const OWNER_EMAIL = 'daveed@bridgit.io';
const REPLY_ADDRESS = 'claude@reply.shiftshapr.com';
const RELAY = process.env.OWNER_MAIL_RELAY || 'https://relay.shiftshapr.com';
const ENV_FILE = process.env.OWNER_REPLIES_ENV || path.join(os.homedir(), '.config', 'owner-replies', 'env');
const CANOPI_ROOT = process.env.OWNER_NOTIFY_EMAIL_ROOT || '/home/ubuntu/canopi-prod';
const SENT_DIR = process.env.OWNER_MAIL_SENT_DIR || path.join(os.homedir(), 'owner-replies', 'sent');

const sentFile = (messageId, dir = SENT_DIR) => path.join(dir, `${String(messageId).replace(/[^A-Za-z0-9_.@-]/g, '_')}.json`);

/** Save a sent mail by Message-ID. Never throws: a failed save must not fail the send. */
function saveSent({ message_id, subject, text, inReplyTo }, dir = SENT_DIR) {
  if (!message_id) return false;
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(sentFile(message_id, dir), JSON.stringify({ message_id, subject, text, in_reply_to: inReplyTo || '', sent_at: new Date().toISOString() }, null, 2));
    return true;
  } catch { return false; }
}

/** The mail box #2 sent with this Message-ID (a reply's In-Reply-To), or null. */
function findSent(messageId, dir = SENT_DIR) {
  if (!/^<[^<>\s]+@[^<>\s]+>$/.test(String(messageId || '').trim())) return null;
  try { return JSON.parse(fs.readFileSync(sentFile(String(messageId).trim(), dir), 'utf8')); } catch { return null; }
}

function readEnvFile(p) {
  const out = {};
  try {
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)=(.*)$/);
      if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '').trim();
    }
  } catch { /* missing file: relay unavailable */ }
  return out;
}

async function viaRelay({ subject, text, inReplyTo }, { fetchImpl = globalThis.fetch, token } = {}) {
  if (!token) return { ok: false, error: 'no_jobs_token' };
  try {
    const res = await fetchImpl(`${RELAY}/jobs/send`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ subject, text, ...(inReplyTo ? { in_reply_to: inReplyTo } : {}) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: `relay_${res.status}` };
    return { ok: true, via: 'relay', message_id: data.message_id };
  } catch (e) {
    return { ok: false, error: `relay_unreachable ${e.message}` };
  }
}

async function viaResend({ subject, text }) {
  let env;
  try { env = require(path.join(CANOPI_ROOT, 'node_modules', 'dotenv')).parse(fs.readFileSync(path.join(CANOPI_ROOT, '.env'))); }
  catch { return { ok: false, error: 'resend_config_unreadable' }; }
  const { sendEmail } = require(path.join(CANOPI_ROOT, 'lib', 'email.js'));
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const r = await sendEmail({
    to: OWNER_EMAIL, subject, text,
    html: `<pre style="font-family:inherit;white-space:pre-wrap">${esc(text)}</pre>`,
    headers: { 'Reply-To': REPLY_ADDRESS },
  }, { env, log: () => {} });
  return r.ok ? { ok: true, via: 'resend', message_id: r.id } : { ok: false, error: `resend ${r.error} ${r.status || ''}` };
}

const FOOTER = `\n\n--\nReply to this email with instructions (for example "yes", "not yet", or what to change). Claude reads replies within about 5 minutes and confirms by email.`;

async function sendOwnerMail({ subject, text, inReplyTo, footer = true }, deps = {}) {
  if (!subject || !text) return { ok: false, error: 'subject and text required' };
  const body = footer && !text.includes('Reply to this email') ? text + FOOTER : text;
  const token = deps.token !== undefined ? deps.token : readEnvFile(ENV_FILE).JOBS_TOKEN;
  const r = await viaRelay({ subject: String(subject).slice(0, 300), text: body, inReplyTo }, { fetchImpl: deps.fetchImpl, token });
  if (r.ok) { saveSent({ message_id: r.message_id, subject: String(subject).slice(0, 300), text: body, inReplyTo }, deps.sentDir); return r; }
  if (deps.noFallback) return r;
  const f = await (deps.resend || viaResend)({ subject: String(subject).slice(0, 200), text: body });
  return f.ok ? { ...f, relay_error: r.error } : { ok: false, error: `${r.error}; ${f.error}` };
}

module.exports = { sendOwnerMail, readEnvFile, saveSent, findSent, OWNER_EMAIL, REPLY_ADDRESS, ENV_FILE, SENT_DIR };
