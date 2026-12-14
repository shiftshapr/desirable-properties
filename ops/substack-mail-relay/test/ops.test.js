import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const env = { SEND_TOKEN: 'send-secret', OPS_ORIGIN: 'https://ops-box2.example', OPS_AGENT_TOKEN: 'agent-tok',
  OPS_ACCESS_ID: 'id.access', OPS_ACCESS_SECRET: 'sec' };

function mock() {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return new Response('{"timers":"x"}', { status: 200, headers: { 'content-type': 'application/json' } }); };
  return calls;
}
const req = (p, { method = 'GET', token = 'send-secret' } = {}) =>
  new Request('https://relay.shiftshapr.com' + p, { method, headers: token ? { authorization: `Bearer ${token}` } : {} });

test('ops: no bearer or wrong bearer is 401 and nothing is forwarded', async () => {
  const calls = mock();
  assert.equal((await worker.fetch(req('/ops/status', { token: null }), env)).status, 401);
  assert.equal((await worker.fetch(req('/ops/status', { token: 'nope' }), env)).status, 401);
  assert.equal(calls.length, 0);
});

test('ops: forwards path, query and method with the agent and Access tokens', async () => {
  const calls = mock();
  const r = await worker.fetch(req('/ops/logs/review-close?lines=50'), env);
  assert.equal(r.status, 200);
  assert.equal(calls[0].url, 'https://ops-box2.example/logs/review-close?lines=50');
  assert.equal(calls[0].init.headers.authorization, 'Bearer agent-tok');
  assert.equal(calls[0].init.headers['cf-access-client-id'], 'id.access');
  assert.equal(calls[0].init.headers['cf-access-client-secret'], 'sec');
  await worker.fetch(req('/ops/run/session-deck', { method: 'POST' }), env);
  assert.equal(calls[1].init.method, 'POST');
});

test('ops: other methods refused; unconfigured is 503', async () => {
  const calls = mock();
  assert.equal((await worker.fetch(req('/ops/status', { method: 'DELETE' }), env)).status, 405);
  assert.equal((await worker.fetch(req('/ops/status'), { SEND_TOKEN: 'send-secret' })).status, 503);
  assert.equal(calls.length, 0);
});
