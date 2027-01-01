// Run: node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --test scripts/edition-run.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editionParam, readEditionRun, whereItIs } from '../src/lib/workflows/edition-run.ts';

const stage = (number, id, label, status) => ({ number, id, label, status, steps: [] });
const run = (stages) => ({
  run: { id: '1.1', label: 'Version 1.1' },
  runs: [{ id: '1.1', label: 'Version 1.1', current: true }],
  stages,
  summary: {
    done: stages.filter((s) => s.status === 'done').length,
    total: stages.length,
    current: stages.filter((s) => s.status === 'open' || s.status === 'attention').map((s) => s.id),
  },
});

test('only an edition number or "current" reaches Gov Hub', () => {
  assert.equal(editionParam('1.1'), '1.1');
  assert.equal(editionParam('current'), 'current');
  for (const bad of ['', '1', '../events', '1.1/events', '1.1?x=1']) assert.equal(editionParam(bad), null, bad);
});

test('the headline names the stage the edition is in', () => {
  const one = [stage(1, 'collect', 'Collect proposals', 'done'), stage(2, 'comment', 'Read and comment', 'open')];
  assert.equal(whereItIs(run(one)), 'Now in stage 2. Read and comment');
  const two = [stage(1, 'publish', 'Publish', 'open'), stage(2, 'stores', 'Kindle, print and stores', 'attention')];
  assert.equal(whereItIs(run(two)), 'Now in stages 1. Publish and 2. Kindle, print and stores');
  assert.equal(whereItIs(run([stage(1, 'publish', 'Publish', 'done')])), 'Version 1.1 has been through all 1 stages');
});

test('an answer from a Gov Hub without the workflow is not a run', () => {
  assert.equal(readEditionRun({ error: 'Not found' }), null);
  assert.equal(readEditionRun(null), null);
  assert.ok(readEditionRun(run([stage(1, 'collect', 'Collect proposals', 'open')])));
});
