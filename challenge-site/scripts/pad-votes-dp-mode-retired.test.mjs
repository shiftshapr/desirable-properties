// Pad votes cleanups (owner yes, 9 Dec 2026): Gov Hub is the only store of votes. The DP site's "DP mode" is gone:
// no PAD_VOTES_BACKEND switch, no hard-coded council list, no hand-made voter-name lists, and no code that reads or
// writes the old vote tables (dp_ballot, dp_ballot_vote, dp_pad_advisory, dp_session_proposal_support,
// dp_screening_objection, dp_voter_setting). dp_ballot_vote_attribution stays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OLD_TABLES = /\b(dp_ballot_vote|dp_ballot|dp_pad_advisory|dp_session_proposal_support|dp_screening_objection|dp_voter_setting)\b(?!_attribution)/;

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(ts|tsx|mjs|js)$/.test(name)) out.push(p);
  }
  return out;
}

test('the hard-coded council list and voter-name lists are gone', () => {
  assert.equal(existsSync(join(ROOT, 'src/lib/screening/council-members.server.ts')), false);
  assert.equal(existsSync(join(ROOT, 'src/lib/ballots/voter-names.server.ts')), false);
  for (const f of files(join(ROOT, 'src'))) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /\b(interimCouncil|VOTER_NAMES|VOTER_MERGE)\b/, f);
  }
});

test('no PAD_VOTES_BACKEND switch: Gov Hub is the only path', () => {
  for (const f of [...files(join(ROOT, 'src')), join(ROOT, 'ecosystem.config.js'), join(ROOT, 'ecosystem.staging.config.js')]) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /PAD_VOTES_BACKEND|padVotesBackend/, f);
  }
});

test('no site code or admin script reads or writes the old DP vote tables', () => {
  for (const f of [...files(join(ROOT, 'src')), join(ROOT, 'scripts/ballot-admin.mjs')]) {
    const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, OLD_TABLES, f);
  }
});
