import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAgent, resolveFile, sitePath, JOBS } from '../agent.js';

const TOKEN = 'x'.repeat(40);
let dir, server, base, calls, fetched;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-agent-'));
  const handoff = path.join(dir, 'handoff');
  fs.mkdirSync(path.join(handoff, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(handoff, 'sub', 'a.json'), '{"ok":1}');
  fs.writeFileSync(path.join(handoff, 'b.sh'), 'echo');
  fs.writeFileSync(path.join(handoff, 'big.log'), 'x'.repeat(200 * 1024 + 1));
  fs.writeFileSync(path.join(dir, 'secret.txt'), 'no');
  fs.symlinkSync(path.join(dir, 'secret.txt'), path.join(handoff, 'link.txt'));
  calls = [];
  fetched = [];
  const exec = async (cmd, args) => { calls.push([cmd, ...args]); return { code: 0, stdout: 'Result=success\nActiveState=inactive\n', stderr: '' }; };
  const fetchFn = async (url) => { fetched.push(url); return new Response('{"x":1}', { status: 200 }); };
  server = createAgent({ token: TOKEN, handoff, audit: path.join(dir, 'audit.log'), exec, fetchFn });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const get = (p, opts = {}) => fetch(base + p, { headers: { authorization: `Bearer ${TOKEN}` }, ...opts });

test('no token or wrong token: 401, nothing run', async () => {
  assert.equal((await fetch(base + '/status')).status, 401);
  assert.equal((await fetch(base + '/run/ballot-mail', { method: 'POST', headers: { authorization: 'Bearer nope' } })).status, 401);
  assert.equal(calls.length, 0);
});

test('status lists timers and every job', async () => {
  const r = await get('/status');
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.deepEqual(Object.keys(b.jobs), Object.keys(JOBS));
  assert.equal(b.jobs['ballot-mail'].Result, 'success');
});

test('run: only allowlisted units, via systemctl start', async () => {
  calls.length = 0;
  assert.equal((await get('/run/session-deck', { method: 'POST' })).status, 202);
  assert.deepEqual(calls[0], ['systemctl', '--user', 'start', '--no-block', 'dp-session-deck.service']);
  assert.equal((await get('/run/rm -rf', { method: 'POST' })).status, 404);
  assert.equal((await get('/run/estate-memory-tunnel', { method: 'POST' })).status, 404);
  assert.equal((await get('/run/session-deck')).status, 404); // GET is not run
  assert.equal(calls.length, 1);
});

test('logs: lines capped at 300', async () => {
  calls.length = 0;
  await get('/logs/review-close?lines=5000');
  assert.deepEqual(calls[0].slice(0, 6), ['journalctl', '--user', '-u', 'dp-review-close.service', '-n', '300']);
});

test('file: inside handoff, allowed types, size, no symlink escape', async () => {
  assert.equal((await get('/file?path=sub/a.json')).status, 200);
  assert.equal((await get('/file?path=~/handoff/sub/a.json')).status, 200);
  for (const p of ['b.sh', 'big.log', 'link.txt', '../secret.txt', '/etc/passwd', 'nope.json'])
    assert.equal((await get('/file?path=' + encodeURIComponent(p))).status, 400, p);
});

test('site: only /api and /roundups on desirableproperties.org', async () => {
  assert.equal((await get('/site?path=' + encodeURIComponent('/api/ballots/x'))).status, 200);
  assert.equal(fetched[0], 'https://desirableproperties.org/api/ballots/x');
  for (const p of ['/admin', '//evil.com/api', '/api/../admin', 'api/x', 'https://evil.com/api'])
    assert.throws(() => sitePath(p), p);
});

test('every call is audited', () => {
  const lines = fs.readFileSync(path.join(dir, 'audit.log'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.ok(lines.some((l) => l.status === 401 && !l.ok));
  assert.ok(lines.some((l) => l.path === '/run/session-deck' && l.status === 202));
});

test('refuses to start without a strong token', () => {
  assert.throws(() => createAgent({ token: 'short' }));
});

test('resolveFile rejects null bytes', () => {
  assert.throws(() => resolveFile('a\0.json', dir));
});
