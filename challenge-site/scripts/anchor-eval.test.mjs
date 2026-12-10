// Anchor evaluation (pure parts): lost anchors get a re-anchor suggestion or "covered", and hashes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anchorInputHash, lostOutcome } from '../src/lib/anchor-eval-core.ts';

const PASSAGES = ['# DP18', '## 3. Feedback profiles', 'Small communities may use a light profile.', '## 4. Testing'];

test('a lost anchor relocates onto the block Claude names, keeping its placement', () => {
  assert.deepEqual(lostOutcome({ verdict: 'relocate', best_block: 2, placement: 'replace' }, PASSAGES), {
    verdict: 'better_elsewhere',
    suggestedPassage: PASSAGES[2],
    suggestedMode: 'replace',
  });
  assert.equal(lostOutcome({ verdict: 'relocate', best_block: 2, placement: 'sideways' }, PASSAGES).suggestedMode, 'insert_after');
});

test('covered names the covering block; unclear or a missing block is no flag', () => {
  assert.deepEqual(lostOutcome({ verdict: 'covered', best_block: 2, placement: 'insert' }, PASSAGES), {
    verdict: 'covered',
    suggestedPassage: PASSAGES[2],
    suggestedMode: null,
  });
  assert.equal(lostOutcome({ verdict: 'unclear', best_block: -1, placement: 'insert' }, PASSAGES).verdict, 'best');
  assert.equal(lostOutcome({ verdict: 'relocate', best_block: 99, placement: 'insert' }, PASSAGES).verdict, 'best');
});

test('anchored hashes are unchanged; a lost anchor hashes differently so it is evaluated again', () => {
  const c = { patchMode: 'replace', originalText: 'Old text', proposedText: 'New text' };
  assert.equal(anchorInputHash(c), anchorInputHash({ ...c, lost: false }));
  assert.notEqual(anchorInputHash(c), anchorInputHash({ ...c, lost: true }));
});
