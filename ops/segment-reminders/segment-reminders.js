#!/usr/bin/env node
'use strict';
/**
 * Segment reminders (box2, timer every 15 min). Daveed, 15 Dec 2026: "go" to a job that emails co-leads their
 * Thursday and Sunday reminders and tells admins when someone steps back late. Rules in README.md.
 *
 * Each tick:
 *   1. read the sign-ups from Gov Hub (segments-remote.py over ssh to box1's ~/gov-hub-prod; SEGMENTS_GOVHUB=dev reads
 *      box2's staging ~/gov-hub-dev instead). If that Gov Hub has no sign-ups yet ({live:false}) the job waits quietly;
 *   2. compare with the last tick's snapshot and tell the owner (notify-owner-remote, same as every box2 job) about late
 *      step-backs and new requests for gated seats; notices that fail stay queued and are retried;
 *   3. for each day whose Thursday (9 AM local, 4 days before) or Sunday (9 AM, the day before) reminder is due, email
 *      every confirmed host and co-lead once per stage via Zoho from Claude (claude@bridgit.io, council-notice send path),
 *      skipping do-not-email lists, bounces and dead domains. If the lists can't be read, it holds and, after MAX_TRIES
 *      ticks, tells the owner. At the Thursday reminder the owner also gets one note per day listing parts with no lead.
 *
 * Usage: segment-reminders.js [--dry-run] [--date YYYY-MM-DD] [--now ISO] [--no-notify]
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const core = require('./segment-reminders-core');

const HOME = os.homedir();
const LIB = process.env.SESSION_DRAFTS_LIB || path.join(HOME, 'handoff/session-drafts/lib');
const DIR = process.env.SEGMENT_REMINDERS_DIR || path.join(HOME, 'handoff/segment-reminders');
const GOVHUB = process.env.SEGMENTS_GOVHUB || 'prod';
const SITE = process.env.DP_SITE || (GOVHUB === 'dev' ? 'https://staging.desirableproperties.org' : core.SITE_DEFAULT);
const GROUP = process.env.SEGMENTS_GROUP || 'dp';
const OWNER = 'daveed@bridgit.io';
const MAX_TRIES = Number(process.env.MAX_TRIES || 4);
const READ_ALERT_TRIES = 8; // about 2 hours of a Gov Hub that can't be read
const DELAY_MS = 3000;
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', 'box1'];
const REPO = process.env.DP_REPO || path.join(HOME, 'repos/desirable-properties');

const keyOf = (email, seg) => crypto.createHash('sha256').update(`dp-segment-reminder:${core.norm(email)}:${seg}`).digest('hex').slice(0, 32);

/* ---------------- real dependencies ---------------- */

function realDeps() {
  const cn = require(path.join(LIB, 'council-notice')).realDeps;
  const render = require(path.join(LIB, 'council-notice-core')).render;
  const suppress = require(path.join(LIB, 'suppress'));
  return {
    now: () => new Date(),
    sleep: cn.sleep,
    send: cn.send,
    notify: cn.notify,
    lists: () => cn.lists(),
    dropDeadDomains: (people) => suppress.dropDeadDomains(people),
    html(body, footer) {
      const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return render(body).replace(/<\/div>$/, `<p style="margin:22px 0 0;font-size:12px;color:#777">${esc(footer)}</p></div>`);
    },
    scheduled() { // book club chapters by date from the site's book-club.ts (origin/main), as the site shows them
      const src = execFileSync('git', ['-C', REPO, 'show', 'origin/main:challenge-site/src/data/book-club.ts'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const tmp = path.join(os.tmpdir(), `segrem-book-club-${process.pid}-${Date.now()}.ts`);
      fs.writeFileSync(tmp, src);
      try {
        const out = execFileSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', `const m = await import(${JSON.stringify(`file://${tmp}`)}); console.log(JSON.stringify(m.BOOK_CLUB.meetings.map((x) => [x.id, x.chapter])));`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000 });
        const map = new Map(JSON.parse(out.trim().split('\n').pop()));
        return (date, key) => (key === 'book_club' ? map.get(date) || null : null);
      } finally { try { fs.unlinkSync(tmp); } catch { /* gone */ } }
    },
    read() {
      const py = `PARAMS = ${JSON.stringify({ group: GROUP, days: 63 })}\n` + fs.readFileSync(path.join(__dirname, 'segments-remote.py'), 'utf8');
      const out = GOVHUB === 'dev'
        ? execFileSync('bash', ['-lc', 'cd ~/gov-hub-dev && PYTHONPATH=. timeout 90 .venv/bin/python -'], { input: py, encoding: 'utf8', timeout: 120000, maxBuffer: 16 << 20, stdio: ['pipe', 'pipe', 'pipe'] })
        : execFileSync('ssh', [...SSH, 'cd ~/gov-hub-prod && FLASK_ENV=production PYTHONPATH=. timeout 90 .venv/bin/python -'], { input: py, encoding: 'utf8', timeout: 120000, maxBuffer: 16 << 20, stdio: ['pipe', 'pipe', 'pipe'] });
      const line = out.split('\n').find((l) => l.startsWith('SEG_JSON='));
      if (!line) throw new Error('no segment data returned');
      return JSON.parse(line.slice('SEG_JSON='.length));
    },
  };
}

/* ---------------- state ---------------- */

function store(dir) {
  const p = (...a) => path.join(dir, ...a);
  fs.mkdirSync(p('sent'), { recursive: true });
  fs.mkdirSync(p('told'), { recursive: true });
  const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(p(f), 'utf8')); } catch { return d; } };
  const writeJson = (f, o) => { fs.mkdirSync(path.dirname(p(f)), { recursive: true }); fs.writeFileSync(p(f), JSON.stringify(o, null, 1), { mode: 0o600 }); };
  return {
    snapshot: () => readJson('snapshot.json', null),
    saveSnapshot: (s) => writeJson('snapshot.json', s),
    queue: () => readJson('notice-queue.json', []),
    saveQueue: (q) => writeJson('notice-queue.json', q),
    sent: (date, stage) => readJson(`sent/${date}/${stage}.json`, {}),
    saveSent: (date, stage, s) => writeJson(`sent/${date}/${stage}.json`, s),
    tries: (id) => Number(readJson('tries.json', {})[id] || 0),
    setTries: (id, n) => { const t = readJson('tries.json', {}); if (n) t[id] = n; else delete t[id]; writeJson('tries.json', t); },
    told: (id) => fs.existsSync(p('told', id)),
    markTold: (id, text) => fs.writeFileSync(p('told', id), `${new Date().toISOString()} ${text}\n`),
    log: (line) => fs.appendFileSync(p('segment-reminders.log'), `${new Date().toISOString()} ${line}\n`),
  };
}

/* ---------------- one tick ---------------- */

async function tick(deps, st, opts = {}) {
  const now = opts.now ? new Date(opts.now) : deps.now();
  const say = (line) => { st.log(opts.dry ? `[dry-run] ${line}` : line); if (opts.echo) console.log(line); };
  const notify = (subject, text) => {
    if (opts.dry || opts.noNotify) { say(`owner notice suppressed: ${subject}`); if (opts.echo) console.log(`\n----- notice -----\nSubject: ${subject}\n\n${text}\n-----\n`); return true; }
    let r; try { r = deps.notify(subject, text); } catch (e) { r = { ok: false, out: e.message }; }
    say(`notify owner: ${subject}: ${r.out}`); return r.ok;
  };
  const result = { notices: [], days: [] };

  let data;
  try { data = deps.read(); st.setTries('read', 0); } catch (e) {
    const n = st.tries('read') + 1; st.setTries('read', n);
    say(`Gov Hub not readable (${String(e.message).split('\n')[0]}); tick ${n}`);
    if (n >= READ_ALERT_TRIES && !st.told('read') && notify('DP segment reminders: Gov Hub not readable',
      `The segment reminder job on box2 could not read the sign-ups from Gov Hub ${n} times in a row (about ${n * 15} minutes). No reminders or admin notices go out until it can.\n\nLast error: ${String(e.message).split('\n')[0]}\nLog: ~/handoff/segment-reminders/segment-reminders.log`)) st.markTold('read', 'read failures');
    return { ...result, error: 'read' };
  }
  if (st.told('read')) { try { fs.unlinkSync(path.join(DIR, 'told', 'read')); } catch { /* gone */ } }
  if (!data.live) { say(`Gov Hub (${GOVHUB}) has no segment sign-ups yet (${data.why || 'not live'}); waiting`); return { ...result, live: false }; }
  let scheduled = null;
  if (deps.scheduled) { try { scheduled = deps.scheduled(); } catch (e) { say(`book club schedule not readable (${String(e.message).split('\n')[0]}); chapters only as the co-leads named them`); } }
  for (const d of data.days || []) core.fillScheduled(d, scheduled);
  const days = (data.days || []).filter((d) => !opts.only || d.date === opts.only);
  const ctx = { site: SITE, tz: data.tz, title: data.title };

  // 2. admin notices from changes since the last tick (queued until sent)
  const prev = st.snapshot();
  const events = prev ? core.changes(prev, data.days || [], now) : [];
  const queue = opts.dry ? [...events] : [...st.queue(), ...events];
  const left = [];
  for (const ev of queue) {
    const m = core.noticeText(ev, ctx);
    result.notices.push({ type: ev.type, subject: m.subject });
    if (!notify(m.subject, m.text)) left.push(ev);
  }
  if (!opts.dry) { st.saveQueue(left); st.saveSnapshot(core.snapshot(data.days || [])); }
  if (!prev) say(opts.dry ? 'no snapshot yet (a dry run saves none); changes are reported from the tick after the first real one' : 'first tick: snapshot saved; changes are reported from the next tick');

  // 3. reminders
  let lists = null, listsError = null;
  for (const day of days) {
    const stage = core.stageDue(day, now);
    if (!stage) continue;
    const id = `${day.date}.${stage}`;
    const dr = { date: day.date, stage, sent: [], skipped: [], already: 0, failed: [] };
    result.days.push(dr);

    if (stage === 'thursday' && !st.told(`uncovered.${day.date}`)) {
      const u = core.uncoveredText(day, ctx);
      if (u && notify(u.subject, u.text) && !opts.dry) st.markTold(`uncovered.${day.date}`, u.subject);
      if (u) result.notices.push({ type: 'uncovered', subject: u.subject });
    }

    if (!lists && !listsError) { try { lists = await deps.lists(); } catch (e) { listsError = String(e.message).split('\n')[0]; } }
    const sent = st.sent(day.date, stage);
    if (!lists) {
      dr.held = `opt-out lists not readable (${listsError})`;
      say(`${id}: HOLD: ${dr.held}`);
      if (opts.dry) continue;
      const n = st.tries(id) + 1; st.setTries(id, n);
      if (n >= MAX_TRIES && !st.told(id) && notify(`DP segment reminders held: ${stage} reminder for ${day.date}`,
        `The ${stage} reminders to the people leading the ${day.date} session are held: ${dr.held}. The job never sends without the do-not-email lists. It retries every 15 minutes.\nLog: ~/handoff/segment-reminders/segment-reminders.log`)) st.markTold(id, dr.held);
      continue;
    }
    const rc = core.recipients(day, lists, sent, { keyOf, owner: OWNER });
    dr.already = rc.already.length;
    for (const k of rc.skipped) { dr.skipped.push(k); say(`${id}: skip ${k.name} on ${k.seg} (${k.why})`); }
    let todo = rc.todo;
    if (deps.dropDeadDomains && todo.length) {
      try {
        const dd = await deps.dropDeadDomains(todo);
        for (const x of dd.dead) { dr.skipped.push({ name: x.name, seg: x.seg.key, why: `no mail domain (${x.domain})` }); say(`${id}: skip ${x.name} (no mail domain ${x.domain})`); }
        todo = dd.ok;
      } catch (e) { say(`${id}: domain check failed (${e.message}); sending without it`); }
    }
    let consecutive = 0;
    for (let i = 0; i < todo.length; i++) {
      const p = todo[i];
      const msg = core.compose({ stage, day, seg: p.seg, person: p, title: data.title, tz: data.tz, site: SITE });
      if (opts.dry) { dr.sent.push(p.name); say(`${id}: would send to ${p.name} (${p.seg.key})`); if (opts.echo) console.log(`\n----- ${id} ${p.seg.key} -> ${p.name} -----\nSubject: ${msg.subject}\n\n${msg.body}\n\n${core.FOOTER}\n-----\n`); continue; }
      let r; try { r = await deps.send(p.email, msg.subject, deps.html(msg.body, core.FOOTER)); } catch (e) { r = { ok: false, error: e.message }; }
      if (r.ok) {
        consecutive = 0;
        sent[p.key] = { name: p.name, seg: p.seg.key, at: new Date().toISOString(), zohoMessageId: r.messageId || null, subject: msg.subject };
        st.saveSent(day.date, stage, sent); dr.sent.push(p.name); say(`${id}: sent ${p.name} (${p.seg.key})`);
      } else {
        consecutive++; dr.failed.push([p.name, r.error]); say(`${id}: send FAILED ${p.name}: ${r.error}`);
        if (consecutive >= 3) { say(`${id}: 3 failures in a row; stopping this tick`); break; }
      }
      if (i < todo.length - 1) await deps.sleep(DELAY_MS);
    }
    const ownerKey = keyOf(OWNER, 'owner-summary');
    if (rc.ownerItems.length && !sent[ownerKey]) { // the owner gets one summary per day and stage, not a volunteer's reminder per seat
      const msg = core.composeOwner({ stage, day, segs: rc.ownerItems.map((p) => p.seg), title: data.title, tz: data.tz, site: SITE });
      if (notify(msg.subject, msg.body) && !opts.dry) { sent[ownerKey] = { name: 'owner summary', segs: rc.ownerItems.map((p) => p.seg.key), at: new Date().toISOString(), via: 'notify' }; st.saveSent(day.date, stage, sent); }
      dr.sent.push('owner summary');
    }
    if (dr.failed.length && !opts.dry) {
      const n = st.tries(id) + 1; st.setTries(id, n);
      if (n >= MAX_TRIES && !st.told(id) && notify(`DP segment reminders partly failed: ${stage} reminder for ${day.date}`,
        `Failed: ${dr.failed.map(([nm, e]) => `${nm} (${e})`).join('; ')}. It keeps retrying every 15 minutes until the reminder window ends.`)) st.markTold(id, 'send failures');
    } else if (!opts.dry) st.setTries(id, 0);
    if (dr.sent.length) say(`${id}: ${opts.dry ? 'would send' : 'sent'} ${dr.sent.length}; ${dr.already} earlier; ${dr.skipped.length} skipped`);
  }
  return result;
}

module.exports = { tick, store, realDeps, keyOf };

/* ---------------- CLI ---------------- */

if (require.main === module) {
  const argv = process.argv.slice(2);
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
  const opts = { dry: argv.includes('--dry-run'), only: arg('--date'), now: arg('--now'), noNotify: argv.includes('--no-notify') };
  opts.echo = opts.dry || argv.includes('--echo');
  const st = store(DIR);
  tick(realDeps(), st, opts).then((r) => { if (opts.echo) console.log(JSON.stringify({ notices: r.notices, days: r.days.map((d) => ({ ...d, skipped: d.skipped.length })) }, null, 1)); })
    .catch((e) => { st.log(`ERROR ${e.stack || e.message}`); console.error(e.message); process.exit(1); });
}
