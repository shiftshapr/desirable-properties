// dp-ops-agent: a small, allowlisted HTTP agent on box2 so cloud threads can check and rerun DP jobs
// without the MacBook. Listens on 127.0.0.1 only; reached through a Cloudflare Tunnel behind Cloudflare
// Access and the relay Worker's /ops/* route. Every request needs OPS_AGENT_TOKEN (constant-time compare).
//
//   GET  /status                 timers + last result of each allowlisted job
//   GET  /logs/<job>?lines=N     journalctl --user -u <unit>, N <= 300
//   POST /run/<job>              systemctl --user start <unit>.service (allowlisted units only)
//   GET  /file?path=P            read-only, under ~/handoff/, .json/.md/.log/.txt, <= 200 KB, no symlink escape
//   GET  /site?path=P            GET https://desirableproperties.org/<P>, only /api/* and /roundups/*
//
// Every call is appended to the audit log (OPS_AGENT_AUDIT, default ~/handoff/ops-agent/audit.log).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

export const JOBS = {
  'ballot-mail': 'dp-ballot-mail',
  'council-notice': 'dp-council-notice',
  'current-session-check': 'dp-current-session-check',
  'group-watcher': 'dp-group-watcher',
  'heroes-whatsapp': 'dp-heroes-whatsapp',
  'luma-invite-watch': 'dp-luma-invite-watch',
  'morning': 'dp-morning',
  'review-close': 'dp-review-close',
  'review-doc-check': 'dp-review-doc-check',
  'review-open': 'dp-review-open',
  'session-deck': 'dp-session-deck',
  'session-draft': 'dp-session-draft',
  'session-video': 'dp-session-video',
  'subject-check': 'dp-subject-check',
  'token-watch': 'dp-token-watch',
  'video-removals': 'dp-video-removals',
  'owner-replies': 'owner-replies',
  'vote-tick': 'gov-hub-vote-tick',
  'pad-votes-tick': 'gov-hub-pad-votes-tick',
};
export const MAX_LINES = 300;
export const MAX_FILE = 200 * 1024;
const FILE_EXT = new Set(['.json', '.md', '.log', '.txt']);
const SITE = 'https://desirableproperties.org';

export function safeEqual(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  if (!x.length || x.length !== y.length) return false;
  return crypto.timingSafeEqual(x, y);
}

/** Resolve a read-only file request; returns the real path or throws with a reason. */
export function resolveFile(p, root) {
  if (!p || typeof p !== 'string' || p.includes('\0')) throw new Error('path required');
  const realRoot = fs.realpathSync(root);
  const target = path.resolve(realRoot, p.replace(/^~\/handoff\/?/, ''));
  if (!FILE_EXT.has(path.extname(target).toLowerCase())) throw new Error('only .json, .md, .log, .txt');
  let real;
  try { real = fs.realpathSync(target); } catch { throw new Error('not found'); }
  if (real !== realRoot && !real.startsWith(realRoot + path.sep)) throw new Error('outside ~/handoff');
  const st = fs.statSync(real);
  if (!st.isFile()) throw new Error('not a file');
  if (st.size > MAX_FILE) throw new Error('file over 200 KB');
  return real;
}

export function sitePath(p) {
  if (!p || typeof p !== 'string' || !p.startsWith('/') || p.startsWith('//') || p.includes('..') || p.includes('\\'))
    throw new Error('path must start with /api/ or /roundups/');
  if (!/^\/(api|roundups)(\/|$)/.test(p)) throw new Error('path must start with /api/ or /roundups/');
  return SITE + p;
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 20000, maxBuffer: 2 * 1024 * 1024, ...opts }, (err, stdout, stderr) =>
      resolve({ code: err ? (err.code ?? 1) : 0, stdout: String(stdout), stderr: String(stderr) }));
  });
}

export function createAgent({ token, handoff = path.join(os.homedir(), 'handoff'), audit, exec = run, fetchFn = fetch } = {}) {
  if (!token || token.length < 24) throw new Error('OPS_AGENT_TOKEN missing or too short');
  audit = audit || path.join(handoff, 'ops-agent', 'audit.log');
  fs.mkdirSync(path.dirname(audit), { recursive: true });
  const log = (rec) => fs.appendFileSync(audit, JSON.stringify({ at: new Date().toISOString(), ...rec }) + '\n');

  async function status() {
    const timers = await exec('systemctl', ['--user', 'list-timers', '--all', '--no-pager']);
    const jobs = {};
    for (const [name, unit] of Object.entries(JOBS)) {
      const r = await exec('systemctl', ['--user', 'show', `${unit}.service`, '--no-pager',
        '--property=Result,ActiveState,ExecMainStatus,ExecMainExitTimestamp,InactiveEnterTimestamp']);
      const props = Object.fromEntries(r.stdout.trim().split('\n').filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
      jobs[name] = { unit, ...props };
    }
    return { timers: timers.stdout, jobs };
  }

  async function handle(method, url) {
    const parts = url.pathname.split('/').filter(Boolean);
    if (method === 'GET' && url.pathname === '/status') return [200, await status()];
    if (method === 'GET' && parts[0] === 'logs' && parts.length === 2) {
      const unit = JOBS[parts[1]];
      if (!unit) return [404, { error: 'unknown job', jobs: Object.keys(JOBS) }];
      const n = Math.max(1, Math.min(MAX_LINES, parseInt(url.searchParams.get('lines') || '100', 10) || 100));
      const r = await exec('journalctl', ['--user', '-u', `${unit}.service`, '-n', String(n), '--no-pager', '-o', 'short-iso']);
      return [200, { job: parts[1], unit, lines: n, log: r.stdout }];
    }
    if (method === 'POST' && parts[0] === 'run' && parts.length === 2) {
      const unit = JOBS[parts[1]];
      if (!unit) return [404, { error: 'unknown job', jobs: Object.keys(JOBS) }];
      const r = await exec('systemctl', ['--user', 'start', '--no-block', `${unit}.service`]);
      return [r.code === 0 ? 202 : 500, { job: parts[1], unit, started: r.code === 0, stderr: r.stderr.trim() }];
    }
    if (method === 'GET' && url.pathname === '/file') {
      try {
        const real = resolveFile(url.searchParams.get('path'), handoff);
        return [200, { path: real, text: fs.readFileSync(real, 'utf8') }];
      } catch (e) { return [400, { error: e.message }]; }
    }
    if (method === 'GET' && url.pathname === '/site') {
      let target;
      try { target = sitePath(url.searchParams.get('path')); } catch (e) { return [400, { error: e.message }]; }
      const res = await fetchFn(target, { headers: { 'user-agent': 'Mozilla/5.0 (dp-ops-agent)' }, redirect: 'manual' });
      const body = (await res.text()).slice(0, MAX_FILE);
      return [200, { url: target, status: res.status, body }];
    }
    return [404, { error: 'not found' }];
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const ok = safeEqual((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), token);
    let status = 401, body = { error: 'unauthorized' };
    try {
      if (ok) [status, body] = await handle(req.method, url);
    } catch (e) { status = 500; body = { error: String(e.message || e) }; }
    log({ method: req.method, path: url.pathname, query: url.search, ok, status });
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = parseInt(process.env.OPS_AGENT_PORT || '8787', 10);
  createAgent({ token: process.env.OPS_AGENT_TOKEN, audit: process.env.OPS_AGENT_AUDIT })
    .listen(port, '127.0.0.1', () => console.log(`dp-ops-agent on 127.0.0.1:${port}`));
}
