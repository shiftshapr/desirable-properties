'use strict';
/**
 * box2 CLI wrapper around owner-mail.js, for jobs that run elsewhere (for example the ISOC scheduled tasks on
 * Daveed's Mac, reached via `ssh macmini 'ssh box2 ...'`). Sends ONE email to the owner only, from "Claude (jobs)"
 * through the relay, so his reply comes back to box2's owner-replies job.
 *
 *   node ~/owner-replies/send-cli.js <base64 JSON {subject, text, inReplyTo?}>
 *   node ~/owner-replies/send-cli.js --file <path to JSON>
 */
const fs = require('fs');
const { sendOwnerMail } = require('./owner-mail.js');
(async () => {
  let msg;
  try {
    const a = process.argv.slice(2);
    const raw = a[0] === '--file' ? fs.readFileSync(a[1], 'utf8') : Buffer.from(a[0] || '', 'base64').toString('utf8');
    msg = JSON.parse(raw);
  } catch { console.log('send-cli: bad payload'); process.exit(2); }
  if (!msg.subject || !msg.text) { console.log('send-cli: subject and text required'); process.exit(2); }
  const r = await sendOwnerMail({ subject: String(msg.subject), text: String(msg.text), inReplyTo: msg.inReplyTo });
  console.log(r.ok ? `send-cli: sent via ${r.via} ${r.message_id || ''}` : `send-cli: not sent (${r.error})`);
  process.exit(r.ok ? 0 : 4);
})();
