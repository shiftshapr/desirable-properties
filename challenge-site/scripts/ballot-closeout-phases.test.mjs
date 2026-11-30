import test from 'node:test';
import assert from 'node:assert/strict';
import { phaseRows, votingCloseAt, withPublishedDecision } from '../src/lib/sessions/session-phases.ts';

const occ = {
  slug: 't', title: 'T', meetingTitle: 'M', date: '2026-11-23', heldFrom: 'x', heldTo: 'y',
  phaseHistory: [{ phase: 'Voting open', by: 'Clock', at: '2026-11-27T04:00:00Z', scheduled: true }],
};
const DEF = '2026-11-30T04:00:00.000Z';

test('close follows the vote store when it extends the vote', () => {
  assert.equal(votingCloseAt(DEF, { status: 'closed', publishedAt: null, closesAt: '2026-11-30T11:00:00.000Z' }), '2026-11-30T11:00:00.000Z');
  assert.equal(votingCloseAt(DEF, null), DEF);
  assert.equal(votingCloseAt(DEF, { status: 'unavailable', publishedAt: null }), DEF);
});

test('Decision recorded appears once the results are published', () => {
  const now = new Date('2026-11-30T16:00:00Z');
  assert.equal(phaseRows(withPublishedDecision(occ, { status: 'closed', publishedAt: null }, DEF), now).current, 'Voting open');
  const s = withPublishedDecision(occ, { status: 'published', publishedAt: '2026-11-30T15:45:19.363Z' }, DEF);
  assert.equal(phaseRows(s, now).current, 'Decision recorded');
});

test('a data-file entry wins', () => {
  const withEntry = { ...occ, phaseHistory: [...occ.phaseHistory, { phase: 'Decision recorded', by: 'Host', at: '2026-11-30T15:00:00Z' }] };
  assert.equal(withPublishedDecision(withEntry, { status: 'published', publishedAt: '2026-11-30T15:45:19Z' }, DEF), withEntry);
});
