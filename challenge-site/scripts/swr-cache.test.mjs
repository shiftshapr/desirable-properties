// The stale-while-revalidate cache that keeps slow Gov Hub / Canopi reads from holding pages up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { swr, __resetSwr } from '../src/lib/swr-cache.ts';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('a fresh value is served from memory without calling the loader again', async () => {
  __resetSwr();
  let calls = 0;
  const loader = async () => ++calls;
  assert.equal(await swr('a', loader, { freshMs: 10_000 }), 1);
  assert.equal(await swr('a', loader, { freshMs: 10_000 }), 1);
  assert.equal(calls, 1);
});

test('a stale value is returned at once and refreshed in the background', async () => {
  __resetSwr();
  let n = 0;
  const loader = async () => { await sleep(30); return ++n; };
  assert.equal(await swr('b', loader, { freshMs: 0 }), 1);
  const t = Date.now();
  assert.equal(await swr('b', loader, { freshMs: 0 }), 1);
  assert.ok(Date.now() - t < 20, 'did not wait for the refresh');
  await sleep(50);
  assert.equal(await swr('b', loader, { freshMs: 10_000 }), 2);
});

test('with nothing cached, waitMs caps the wait and the load finishes for the next visit', async () => {
  __resetSwr();
  const loader = async () => { await sleep(80); return 'live'; };
  const t = Date.now();
  assert.equal(await swr('c', loader, { freshMs: 10_000, waitMs: 20, fallback: 'later' }), 'later');
  assert.ok(Date.now() - t < 60);
  await sleep(100);
  assert.equal(await swr('c', loader, { freshMs: 10_000, waitMs: 20, fallback: 'later' }), 'live');
});

test('a failed or bad refresh keeps the last good value', async () => {
  __resetSwr();
  assert.equal(await swr('d', async () => 'good', { freshMs: 0 }), 'good');
  await swr('d', async () => { throw new Error('down'); }, { freshMs: 0 });
  await sleep(5);
  assert.equal(await swr('d', async () => 'empty', { freshMs: 0, isBad: (v) => v === 'empty' }), 'good');
  await sleep(5);
  assert.equal(await swr('d', async () => 'x', { freshMs: 10_000 }), 'good');
});

test('one load at a time per key', async () => {
  __resetSwr();
  let calls = 0;
  const loader = async () => { calls++; await sleep(20); return calls; };
  await Promise.all([swr('e', loader, { freshMs: 1000 }), swr('e', loader, { freshMs: 1000 })]);
  assert.equal(calls, 1);
});

test('a bad first answer is served but retried on the next visit', async () => {
  __resetSwr();
  let n = 0;
  const loader = async () => (++n === 1 ? [] : ['wg']);
  const opts = { freshMs: 60_000, isBad: (v) => !v.length };
  assert.deepEqual(await swr('f', loader, opts), []);
  assert.deepEqual(await swr('f', loader, opts), []);
  await sleep(5);
  assert.deepEqual(await swr('f', loader, opts), ['wg']);
});
