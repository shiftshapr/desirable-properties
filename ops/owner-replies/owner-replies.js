'use strict';
/**
 * box #2 owner-replies job (systemd user timer owner-replies.timer, every 5 minutes).
 *
 * 1. Reads Daveed's replies to job emails from the mail relay queue (GET relay.shiftshapr.com/jobs/inbox),
 *    saves each to ~/owner-replies/queue/, and deletes it from the relay.
 * 2. For each saved reply: emails "Got it, working on it" in the same thread, runs Claude Code (claude -p) with
 *    prompt.md + the reply, and emails Claude's report back in the thread.
 *    If his reply answers a mail box #2 sent (In-Reply-To found in ~/owner-replies/sent/), that mail is added to
 *    the prompt, so he can cut the quoted text. Forwards have no such mail and run on their quoted text as before.
 * 3. A failed run is retried once on the next tick; after that Daveed gets a failure email. Nothing is dropped
 *    silently: every reply ends with an email to him.
 *
 * Usage: node owner-replies.js            fetch and process
 *        node owner-replies.js --dry-run  fetch and show what would run; changes nothing
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const { sendOwnerMail, readEnvFile, findSent, ENV_FILE } = require('./owner-mail.js');

const HOME = os.homedir();
const DIR = process.env.OWNER_REPLIES_DIR || path.join(HOME, 'owner-replies');
const QUEUE = path.join(DIR, 'queue');
const DONE = path.join(DIR, 'done');
const FAILED = path.join(DIR, 'failed');
const LOGS = path.join(DIR, 'logs');
const RELAY = process.env.OWNER_MAIL_RELAY || 'https://relay.shiftshapr.com';
const CLAUDE_ENV = path.join(HOME, '.config', 'dp-batch', 'claude.env');
const MAX_ATTEMPTS = 2;
const SENT_KEEP_DAYS = 180;
// systemd's PATH has no ~/.local/bin, where Claude Code lives on box #2.
const CLAUDE_BIN = process.env.CLAUDE_BIN || (fs.existsSync(path.join(HOME, '.local', 'bin', 'claude')) ? path.join(HOME, '.local', 'bin', 'claude') : 'claude');

const log = (...a) => console.log(new Date().toISOString(), ...a);
const safeId = (id) => id.replace(/[^A-Za-z0-9_.:-]/g, '_').replace(/:/g, '_');

async function fetchQueue({ token, fetchImpl = globalThis.fetch, dry = false }) {
  const res = await fetchImpl(`${RELAY}/jobs/inbox`, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`relay inbox HTTP ${res.status}`);
  const { items = [] } = await res.json();
  for (const it of items) {
    const file = path.join(QUEUE, `${safeId(it.id)}.json`);
    if (dry) { log('[dry-run] would take', it.id, JSON.stringify(it.subject || ''), JSON.stringify((it.reply || '').slice(0, 120))); continue; }
    if (!fs.existsSync(file) && !fs.existsSync(path.join(DONE, path.basename(file)))) {
      fs.writeFileSync(file, JSON.stringify({ ...it, attempts: 0 }, null, 2));
    }
    const del = await fetchImpl(`${RELAY}/jobs/inbox?id=${encodeURIComponent(it.id)}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } });
    if (!del.ok) log('could not delete', it.id, del.status);
  }
  return items.length;
}

function claudeToken() {
  const env = readEnvFile(CLAUDE_ENV);
  return env.CLAUDE_CODE_OAUTH_TOKEN || '';
}

/** The job email he replied to, from box #2's own copy, as a prompt section ('' if none). */
function originalSection(item, sentDir) {
  const sent = findSent(item.in_reply_to, sentDir);
  if (!sent) return '';
  return `\n\n=== ORIGINAL JOB EMAIL (box #2's saved copy of the email he replied to; Message-ID ${sent.message_id}, sent ${sent.sent_at}) ===\n`
    + `Subject: ${sent.subject}\n\n${sent.text}\n`;
}

function runClaude(item, { spawn = spawnSync, sentDir } = {}) {
  const prompt = fs.readFileSync(path.join(__dirname, 'prompt.md'), 'utf8') + '\n' + item.text + originalSection(item, sentDir);
  const logFile = path.join(LOGS, `${safeId(item.id)}.log`);
  const r = spawn(CLAUDE_BIN, ['-p', prompt, '--permission-mode', 'bypassPermissions', '--output-format', 'text'], {
    cwd: HOME, encoding: 'utf8', timeout: 2 * 60 * 60 * 1000, maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, CLAUDE_CODE_OAUTH_TOKEN: claudeToken() },
  });
  fs.appendFileSync(logFile, `--- ${new Date().toISOString()} exit ${r.status}${r.error ? ' ' + r.error.message : ''}\n${r.stdout || ''}\n${r.stderr || ''}\n`);
  return { ok: r.status === 0 && !!(r.stdout || '').trim(), report: (r.stdout || '').trim(), status: r.status, logFile };
}

const reSubject = (s) => (/^re:/i.test(s || '') ? s : `Re: ${s || 'your reply'}`);

async function processOne(file, deps = {}) {
  const send = deps.sendOwnerMail || sendOwnerMail;
  const item = JSON.parse(fs.readFileSync(file, 'utf8'));
  const thread = item.message_id || undefined;
  const subject = reSubject(String(item.subject || '').replace(/^(re:\s*)+/i, 'Re: '));
  if (!(item.reply || '').trim()) {
    await send({ subject, text: 'Your reply reached Claude but it was empty, so nothing was done. Reply again with what you want.', inReplyTo: thread, footer: false });
    fs.renameSync(file, path.join(DONE, path.basename(file)));
    return 'empty';
  }
  if (!item.acked) {
    await send({ subject, inReplyTo: thread, footer: false,
      text: `Got your reply ("${item.reply.slice(0, 300)}"). Claude is working on it now and will email you here when it is done.` });
    item.acked = new Date().toISOString();
  }
  item.attempts = (item.attempts || 0) + 1;
  fs.writeFileSync(file, JSON.stringify(item, null, 2));
  const r = (deps.runClaude || runClaude)(item);
  if (r.ok) {
    await send({ subject, text: r.report, inReplyTo: thread });
    fs.renameSync(file, path.join(DONE, path.basename(file)));
    return 'done';
  }
  if (item.attempts >= MAX_ATTEMPTS) {
    await send({ subject, inReplyTo: thread,
      text: `Claude could not finish acting on your reply ("${item.reply.slice(0, 300)}") after ${item.attempts} tries (exit ${r.status}). Nothing more will run for it. Log on box #2: ${r.logFile}. Reply again to retry.` });
    fs.renameSync(file, path.join(FAILED, path.basename(file)));
    return 'failed';
  }
  return 'retry';
}

function pruneSent(dir = path.join(DIR, 'sent'), now = Date.now()) {
  let names = [];
  try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.json')); } catch { return 0; }
  let n = 0;
  for (const f of names) {
    const p = path.join(dir, f);
    if (now - fs.statSync(p).mtimeMs > SENT_KEEP_DAYS * 864e5) { fs.unlinkSync(p); n++; }
  }
  return n;
}

async function main(argv = process.argv.slice(2)) {
  for (const d of [QUEUE, DONE, FAILED, LOGS]) fs.mkdirSync(d, { recursive: true });
  const dry = argv.includes('--dry-run');
  const token = readEnvFile(ENV_FILE).JOBS_TOKEN;
  if (!token) { log('no JOBS_TOKEN in', ENV_FILE, '; nothing to do'); process.exitCode = 1; return; }
  const n = await fetchQueue({ token, dry });
  if (n) log('took', n, 'from relay');
  if (dry) return;
  const files = fs.readdirSync(QUEUE).filter((f) => f.endsWith('.json')).sort();
  for (const f of files) log(f, await processOne(path.join(QUEUE, f)));
  pruneSent();
}

if (require.main === module) main().catch((e) => { console.error(new Date().toISOString(), e.message); process.exitCode = 1; });
module.exports = { processOne, fetchQueue, main, originalSection, pruneSent };
