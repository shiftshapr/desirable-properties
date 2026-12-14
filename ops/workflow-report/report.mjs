#!/usr/bin/env node
/**
 * Reports what box2's DP jobs did for the weekly cycle (workflow dp-weekly-cycle, challenge-site/src/data/workflows/
 * dp-weekly-cycle.json) to the site: POST /api/internal/workflow-event with METAWEB_OPS_SECRET. The admin page
 * /admin/cycle/<meeting date> shows it against what the workflow expects.
 *
 * Stage 1 of the workflow refactor (14 Dec 2026): the jobs are not changed. This reporter reads the marks they already
 * leave on box2 (done files, state JSON, systemd results) and turns them into run events. Later each job posts its own
 * events and this file shrinks. It only reads; the one thing it writes is its own last.json.
 *
 * Every run re-sends everything for the current cycle and the one before (the site keeps each event once), plus one
 * `_coverage` event naming the steps it watches, so silence from those steps reads as "did not run".
 *
 * Usage: node report.mjs [--dry-run] [--cycle YYYY-MM-DD]   (env: METAWEB_OPS_SECRET, DP_SITE)
 * Timer: dp-workflow-report.timer, every 5 minutes.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const HOME = homedir();
const H = (...p) => join(HOME, ...p);
const DRAFTS = H('handoff/session-drafts');
const SITE = process.env.DP_SITE || 'https://desirableproperties.org';
const SOURCE = 'box2 workflow-report';
const MIN_RECORDING_SECONDS = 30 * 60;
const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const cycleArg = args.includes('--cycle') ? args[args.indexOf('--cycle') + 1] : null;

const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const mtime = (f) => (existsSync(f) ? statSync(f).mtime.toISOString() : null);
const isoOrNull = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
/** A marker file's time: an ISO time written inside it, else its mtime. */
function markerTime(f) {
  if (!existsSync(f)) return null;
  const inside = isoOrNull(readFileSync(f, 'utf8').trim().split(/\s/)[0]);
  return inside ?? mtime(f);
}
function addDays(date, n) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** The latest Monday (Pacific) on or before today. */
function currentMonday(now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now);
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
function duration(file) {
  try {
    return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());
  } catch {
    return null;
  }
}
/** systemd's last result for a user unit: { failed, at }. */
function unitResult(unit) {
  try {
    const out = execFileSync('systemctl', ['--user', 'show', unit, '-p', 'Result', '-p', 'ExecMainExitTimestamp'], { encoding: 'utf8' });
    const v = Object.fromEntries(out.trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)));
    const at = v.ExecMainExitTimestamp ? new Date(v.ExecMainExitTimestamp.replace(/ [A-Z]{2,5}$/, ' UTC')).toISOString() : null;
    return { failed: v.Result && v.Result !== 'success', result: v.Result, at };
  } catch {
    return null;
  }
}
function lastJournalLine(unit) {
  try {
    return execFileSync('journalctl', ['--user', '-u', unit, '-n', '20', '--no-pager', '-o', 'cat'], { encoding: 'utf8' })
      .trim().split('\n').filter((l) => !/^(Starting|Finished|Failed to start|.*: (Main process exited|Failed with result|Consumed))/.test(l)).pop() ?? null;
  } catch {
    return null;
  }
}

export function cycleEvents(D) {
  const prevD = addDays(D, -7);
  const nextD = addDays(D, 7);
  const slug = `listening-${D}`;
  const prevSlug = `listening-${prevD}`;
  const ev = [];
  const ok = (step, at, detail = null) => at && ev.push({ cycle: D, step, status: 'ok', at, detail });
  const manual = (step, at, detail) => at && ev.push({ cycle: D, step, status: 'manual', at, detail });
  const fail = (step, at, detail) => at && ev.push({ cycle: D, step, status: 'fail', at, detail });
  const start = (step, at, detail) => at && ev.push({ cycle: D, step, status: 'start', at, detail });

  // Close-out (closeout.py): published / emailed / process settings per ballot slug.
  const close = readJson(H('handoff/dp-ballot-closeout/state.json')) ?? {};
  const settings = readJson(H('handoff/dp-ballot-closeout/settings-state.json')) ?? {};
  // closeout.py logs "<slug> manual close-out" when a person published by hand: the job did not do it.
  let closeLog = '';
  try { closeLog = readFileSync(H('handoff/dp-ballot-closeout/job.log'), 'utf8'); } catch { /* none */ }
  const byHand = (s) => closeLog.includes(`${s} manual close-out`);
  (byHand(prevSlug) ? manual : ok)('prev-results-published', isoOrNull(close._published?.[prevSlug]), byHand(prevSlug) ? 'Published by hand; closeout.py did not' : 'closeout.py');
  ok('prev-results-email', isoOrNull(close._emailed?.[prevSlug]));
  (byHand(slug) ? manual : ok)('results-published', isoOrNull(close._published?.[slug]), byHand(slug) ? 'Published by hand; closeout.py did not' : 'closeout.py');
  ok('results-email', isoOrNull(close._emailed?.[slug]));
  if (settings[slug]) ok('process-settings', isoOrNull(settings[slug].at), `${settings[slug].status}${settings[slug].pr ? `, PR ${settings[slug].pr}` : ''}`);

  // Luma: the invite for meeting D is filed under the previous session's date; the blast under D.
  const inv = [join(DRAFTS, 'luma-invite-sent', prevD), join(DRAFTS, 'luma-invite-sent', `${prevD}b`)].map(markerTime).filter(Boolean).sort();
  ok('luma-invite', inv[0] ?? null, 'Mac task dp-luma-invite');
  ok('luma-blast', markerTime(join(DRAFTS, 'luma-blast-sent', D)), 'Mac task dp-luma-invite');

  // Decks.
  for (const [step, date] of [['deck-built', D], ['next-deck-built', nextD]]) {
    const st = readJson(H('handoff/session-deck/state', `${date}.json`));
    if (st?.built_at) ok(step, isoOrNull(st.built_at), `${st.name ?? 'deck'}${st.url ? ` ${st.url}` : ''}`);
  }

  // Recording: the largest mp4 for D, from the Zoom cloud copy or the Mac mini copy.
  const dirs = [H('dp-video/cloud', D), H('dp-video/sessions', D)].filter(existsSync);
  const mp4s = dirs.flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.mp4')).map((f) => join(d, f)));
  // A bad copy set aside by hand (~/dp-video/bad/<date>-*): it was the automatic path, and it failed.
  const badDir = H('dp-video/bad');
  for (const f of existsSync(badDir) ? readdirSync(badDir).filter((x) => x.startsWith(`${D}-`)) : []) {
    const secs = duration(join(badDir, f));
    fail('recording-copied', mtime(join(badDir, f)), `Automatic copy was ${secs == null ? 'unreadable' : `only ${Math.round(secs)} seconds`} (${f}); set aside`);
  }
  if (mp4s.length) {
    const best = mp4s.sort((a, b) => statSync(b).size - statSync(a).size)[0];
    const secs = duration(best);
    if (secs != null && secs >= MIN_RECORDING_SECONDS) ok('recording-copied', mtime(best), `${Math.round(secs / 60)} min${best.includes('/cloud/') ? ', Zoom cloud recording' : ''}, ${best.replace(HOME, '~')}`);
    else fail('recording-copied', mtime(best), `Recording is only ${secs == null ? '?' : Math.round(secs)} seconds long (${best.replace(HOME, '~')})`);
  }

  // After-meeting draft.
  ok('draft-built', markerTime(join(DRAFTS, 'done', D)) ?? mtime(join(DRAFTS, `${D}-report.md`)), `report ~/handoff/session-drafts/${D}-report.md`);

  // Video.
  const vs = readJson(H('handoff/session-video/state', `${D}.json`));
  const held = join(HOME, 'handoff/session-video/held', `${D}.txt`);
  if (vs?.posted) ok('video-posted', isoOrNull(vs.posted) ?? isoOrNull(vs.uploaded_at), `youtu.be/${vs.video_id}`);
  else if (existsSync(held)) fail('video-posted', mtime(held), `Held: ${readFileSync(held, 'utf8').trim().slice(0, 300)}`);
  else if (vs?.video_id) start('video-posted', isoOrNull(vs.uploaded_at), `Uploaded youtu.be/${vs.video_id} (${vs.privacy ?? '?'}), not on the page yet`);
  // A failed systemd run counts against the cycle whose week it fell in (the jobs work on the latest session).
  const inWeek = (at) => at && Date.parse(at) >= Date.parse(`${D}T18:00:00Z`) && Date.parse(at) < Date.parse(`${nextD}T18:00:00Z`);
  const vu = unitResult('dp-session-video.service');
  if (!vs?.posted && vu?.failed && inWeek(vu.at)) fail('video-posted', vu.at, lastJournalLine('dp-session-video.service') ?? `systemd: ${vu.result}`);
  const du = unitResult('dp-session-deck.service');
  if (du?.failed && du.at && Date.parse(du.at) >= Date.parse(`${prevD}T18:00:00Z`) && Date.parse(du.at) < Date.parse(`${D}T18:00:00Z`) && !readJson(H('handoff/session-deck/state', `${D}.json`))) fail('deck-built', du.at, lastJournalLine('dp-session-deck.service') ?? `systemd: ${du.result}`);

  // Review, screening, ballot mail, heroes.
  ok('review-open-mail', markerTime(join(DRAFTS, 'review-open-done', D)));
  ok('review-closed', markerTime(join(DRAFTS, 'review-done', D)));
  ok('council-notice', markerTime(join(DRAFTS, 'council-notice-done', D)));
  const bm = (stage) => markerTime(join(DRAFTS, 'ballot-mail-done', `${slug}.${stage}`));
  ok('ballot-open-mail', bm('open'));
  ok('ballot-friday', bm('friday'));
  ok('ballot-saturday', bm('saturday'), bm('thanks') ? 'thank-you to voters sent too' : null);
  ok('ballot-sunday', bm('sunday'));
  ok('ballot-final', bm('final'));
  const hw = (stage) => markerTime(join(DRAFTS, 'heroes-whatsapp-done', `${slug}.${stage}`));
  ok('heroes-review', hw('review'));
  ok('heroes-vote', hw('vote'));

  const covered = [
    'prev-results-published', 'prev-results-email', 'results-published', 'results-email', 'process-settings', 'luma-invite', 'luma-blast',
    'deck-built', 'next-deck-built', 'recording-copied', 'draft-built', 'video-posted', 'review-open-mail', 'review-closed',
    'council-notice', 'ballot-open-mail', 'ballot-friday', 'ballot-saturday', 'ballot-sunday', 'ballot-final', 'heroes-review', 'heroes-vote',
  ];
  // Coverage is stamped with the hour, so it is re-sent at most once an hour.
  const hour = new Date(); hour.setUTCMinutes(0, 0, 0);
  ev.push({ cycle: D, step: '_coverage', status: 'ok', at: hour.toISOString(), detail: covered.join(',') });
  return ev;
}

async function main() {
  const D = cycleArg ?? currentMonday();
  const events = [...cycleEvents(addDays(D, -7)), ...cycleEvents(D)].map((e) => ({ workflow: 'dp-weekly-cycle', ...e }));
  const outDir = H('handoff/workflow-report');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'last.json'), JSON.stringify({ at: new Date().toISOString(), cycle: D, events }, null, 1));
  if (DRY) {
    for (const e of events) console.log(e.cycle, e.status.padEnd(5), e.step.padEnd(24), e.at, e.detail ?? '');
    return;
  }
  const secret = process.env.METAWEB_OPS_SECRET;
  if (!secret) throw new Error('METAWEB_OPS_SECRET is not set');
  const r = await fetch(`${SITE}/api/internal/workflow-event`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}`, 'User-Agent': 'dp-workflow-report/1' },
    body: JSON.stringify({ source: SOURCE, events }),
  });
  const body = await r.text();
  console.log(`${new Date().toISOString()} ${D}: ${events.length} events -> HTTP ${r.status} ${body.slice(0, 300)}`);
  if (!r.ok && r.status !== 404) process.exitCode = 1; // 404: the site does not have the endpoint yet
}

main().catch((err) => {
  console.error(`workflow-report failed: ${err.message}`);
  process.exitCode = 1;
});
