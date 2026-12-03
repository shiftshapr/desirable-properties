// Countdown and quorum line shown above the vote while it is open (owner, 3 Dec 2026).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALLOT_2026_11_30 as DEF } from '../src/data/sessions/2026-11-30-ballot.ts';
import { handleBallotGet, quorumProgress, timeLeft } from '../src/lib/ballots/ballot-core.ts';

test('quorum progress for the 30 Nov ballot: 19 of a voting body of 76', () => {
  assert.deepEqual(DEF.quorum, { votes: 19, votingBody: 76 });
  assert.deepEqual(quorumProgress(DEF.quorum, 6), { required: 19, votingBody: 76, voters: 6, needed: 13, met: false });
  assert.deepEqual(quorumProgress(DEF.quorum, 19), { required: 19, votingBody: 76, voters: 19, needed: 0, met: true });
  assert.equal(quorumProgress(DEF.quorum, 25).needed, 0);
  assert.equal(quorumProgress(DEF.quorum, null).met, null, 'unknown count is not shown as 0');
  assert.equal(quorumProgress(undefined, 5), null, 'no quorum, no line');
});

test('time left to the close', () => {
  const close = DEF.closesAt; // Sun 6 Dec 8:40 PM PT
  assert.equal(timeLeft(close, new Date('2026-12-04T04:40:00Z')).text, '3 days 0 hours 0 min');
  assert.equal(timeLeft(close, new Date('2026-12-07T01:39:30Z')).text, '3 hours 0 min 30 sec');
  assert.equal(timeLeft(close, new Date('2026-12-07T04:39:00Z')).text, '1 min 0 sec');
  assert.equal(timeLeft(close, new Date('2026-12-07T04:40:00Z')), null);
});

function deps(now, voterCount) {
  return {
    readSession: async () => null,
    getDefinition: (s) => (s === DEF.slug ? DEF : null),
    getOverride: async () => null,
    myVotes: async () => ({}),
    saveVotes: async () => ({ ok: false, code: 'not_open' }),
    resultRows: async () => [],
    resolve: async (def) => ({ state: 'ready', votable: def, heldBack: [] }),
    voterCount,
    allowHit: () => true,
    now: () => new Date(now),
  };
}

test('GET returns turnout and quorum while open, never before', async () => {
  const open = await (await handleBallotGet(DEF.slug, deps('2026-12-05T00:00:00Z', async () => 7))).json();
  assert.equal(open.ballot.voters, 7);
  assert.deepEqual(open.ballot.quorum, { votes: 19, votingBody: 76 });
  assert.equal(open.results, null, 'still no totals');
  const before = await (await handleBallotGet(DEF.slug, deps('2026-12-03T00:00:00Z', async () => 7))).json();
  assert.equal(before.ballot.voters, undefined);
  const down = await (await handleBallotGet(DEF.slug, deps('2026-12-05T00:00:00Z', async () => { throw new Error('x'); }))).json();
  assert.equal(down.ballot.voters, null);
});
