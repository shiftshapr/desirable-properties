// Pure helpers for the Substack mail relay. No Cloudflare APIs here, so they run under `node --test`.

export const FIRE_TEXT_LIMIT = 65536;

/** Lower-cased bare address from "Name <a@b>" or "a@b". */
export function bareAddress(value) {
  if (!value) return '';
  const m = String(value).match(/<([^>]+)>/);
  return (m ? m[1] : String(value)).trim().toLowerCase();
}

/**
 * True when the message is authenticated as coming from `domain`:
 * DKIM pass signed by that domain (or a subdomain), or DMARC pass for it.
 * Reads every Authentication-Results / ARC-Authentication-Results header value given.
 */
export function isAuthenticatedFrom(authHeaders, domain) {
  const d = domain.toLowerCase().replace(/\./g, '\\.');
  const dkim = new RegExp(`dkim=pass[^;]*header\\.(?:d|i)=@?(?:[a-z0-9-]+\\.)*${d}(?=[\\s;)]|$)`, 'i');
  const dmarc = new RegExp(`dmarc=pass[^;]*header\\.from=(?:[a-z0-9-]+\\.)*${d}(?=[\\s;)]|$)`, 'i');
  return authHeaders.filter(Boolean).some((h) => dkim.test(h) || dmarc.test(h));
}

/**
 * Split a plain-text reply into what the person wrote and the quoted original.
 * Handles "On <date>, <x> wrote:", Zoho/Outlook "---- On ... wrote ----", "From:" blocks,
 * "-----Original Message-----", and ">" quoting.
 */
export function splitReply(text) {
  const body = String(text || '').replace(/\r\n/g, '\n');
  const lines = body.split('\n');
  const markers = [
    /^\s*On .{0,200}wrote:\s*$/i,
    /^\s*-{2,}\s*On .{0,200}wrote\s*-{2,}\s*$/i,
    /^\s*-{3,}\s*Original Message\s*-{3,}\s*$/i,
    /^\s*-{3,}\s*Forwarded message\s*-{3,}\s*$/i,
    /^\s*From:\s.+$/i,
    /^\s*_{10,}\s*$/,
  ];
  let cut = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (markers.some((re) => re.test(lines[i]))) { cut = i; break; }
    // "On Tue, Dec 1, 2026 at 12:31 PM Claude <x>" can wrap onto two lines before "wrote:".
    if (/^\s*On .{0,200}$/i.test(lines[i]) && /wrote:\s*$/i.test(lines[i + 1] || '')) { cut = i; break; }
  }
  const head = lines.slice(0, cut);
  // Drop trailing ">" quoted lines that came before any marker.
  const reply = head.filter((l) => !/^\s*>/.test(l)).join('\n').trim();
  const quoted = [
    ...head.filter((l) => /^\s*>/.test(l)).map((l) => l.replace(/^\s*>\s?/, '')),
    ...lines.slice(cut),
  ].join('\n').trim();
  return { reply, quoted };
}

/** Text handed to the reply task through the fire API, trimmed to the API limit. */
export function buildFireText({ kind = 'a Substack summary', quotedLabel = 'QUOTED SUMMARY', from, date, subject, messageId, inReplyTo, reply, quoted }) {
  const head = [
    `Email reply to ${kind}, relayed by the substack-mail-relay Worker.`,
    `From: ${from}`,
    `Date: ${date || ''}`,
    `Subject: ${subject || ''}`,
    `Message-ID: ${messageId || ''}`,
    `In-Reply-To: ${inReplyTo || ''}`,
    '',
    '=== REPLY (what Daveed wrote) ===',
    reply || '(empty)',
    '',
    `=== ${quotedLabel} (for reference only) ===`,
    '',
  ].join('\n');
  const room = FIRE_TEXT_LIMIT - head.length - 32;
  let q = quoted || '';
  if (q.length > room) q = q.slice(0, Math.max(0, room)) + '\n[...truncated]';
  return head + q;
}

/** RFC 2047 encode a header value when it is not plain ASCII. */
export function encodeHeader(value) {
  const s = String(value);
  if (/^[\x20-\x7e]*$/.test(s)) return s;
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  return `=?UTF-8?B?${b64}?=`;
}

function base64Lines(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/.{1,76}/g, '$&\r\n').trimEnd();
}

/** A plain-text MIME message. `inReplyTo` threads it under an earlier message. */
export function buildMime({ fromName, from, to, replyTo, subject, text, messageId, inReplyTo, date }) {
  const headers = [
    `From: ${encodeHeader(fromName)} <${from}>`,
    `To: <${to}>`,
    `Reply-To: <${replyTo}>`,
    `Subject: ${encodeHeader(subject)}`,
    `Message-ID: ${messageId}`,
    `Date: ${(date || new Date()).toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    'Auto-Submitted: auto-generated',
  ];
  if (inReplyTo) headers.push(`In-Reply-To: ${inReplyTo}`, `References: ${inReplyTo}`);
  return headers.join('\r\n') + '\r\n\r\n' + base64Lines(text) + '\r\n';
}

/** Constant-time string compare for bearer tokens. */
export function safeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
