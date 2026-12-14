import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const calls = [];
const env = { SEND_TOKEN: 'send-secret', OPS_AGENT_TOKEN: 'agent-tok',
  OPS_VPC: { fetch: async (url, init) => { calls.push({ url, init }); return new Response('{"timers":"x"}', { status: 200, headers: { 'content-type': 'application/json' } }); } } };

function mock() { calls.length = 0; return calls; }
const req = (p, { method = 'GET', token = 'send-secret' } = {}) =>
  new Request('https://relay.shiftshapr.com' + p, { method, headers: token ? { authorization: `Bearer ${token}` } : {} });

test('ops: no bearer or wrong bearer is 401 and nothing is forwarded', async () => {
  const calls = mock();
  assert.equal((await worker.fetch(req('/ops/status', { token: null }), env)).status, 401);
  assert.equal((await worker.fetch(req('/ops/status', { token: 'nope' }), env)).status, 401);
  assert.equal(calls.length, 0);
});

test('ops: forwards path, query and method with the agent token through the VPC binding', async () => {
  const calls = mock();
  const r = await worker.fetch(req('/ops/logs/review-close?lines=50'), env);
  assert.equal(r.status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/logs/review-close?lines=50');
  assert.equal(calls[0].init.headers.authorization, 'Bearer agent-tok');
  await worker.fetch(req('/ops/run/session-deck', { method: 'POST' }), env);
  assert.equal(calls[1].init.method, 'POST');
});

test('ops: other methods refused; unconfigured is 503', async () => {
  const calls = mock();
  assert.equal((await worker.fetch(req('/ops/status', { method: 'DELETE' }), env)).status, 405);
  assert.equal((await worker.fetch(req('/ops/status'), { SEND_TOKEN: 'send-secret' })).status, 503);
  assert.equal(calls.length, 0);
});
