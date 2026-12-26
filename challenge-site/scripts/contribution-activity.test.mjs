/** npm run test:contribution-activity: no email address reaches anyone but an admin on /contribution-activity. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { contributionRows, contributionSummary } from '../src/lib/contribution-activity.ts';

const MAIL = /@|%40/;
const row = (over = {}) => ({
  id: 'discuss:1', source: 'discuss', activitySource: 'discuss', sourceApp: 'canopi-embed',
  contributorEmail: 'ada@example.test', contributorName: 'Ada', draftRef: 'DP1', mode: 'publish', tagType: 'patch',
  proposalCount: 1, proposalLabels: ['Patch'], filedAt: '2026-12-01T00:00:00Z', threadId: null, threadTitle: null,
  discussLinks: [{ label: 'Patch', href: 'https://book.example.test/viewer/dp01?canopiMsg=1', messageId: '1' }],
  status: 'published', orphan: false, ...over,
});
const upstream = [
  row(),
  row({ id: 'discuss:2', contributorName: 'ada@example.test' }),
  row({ id: 'discuss:3', contributorEmail: 'bo@example.test', contributorName: null }),
  row({ id: 'ledger-bo@example.test-4', contributorEmail: 'Bo@Example.test', contributorName: 'Bo' }),
  row({ id: 'discuss:5', contributorEmail: '', contributorName: null }),
  row({
    id: 'discuss:6', proposalLabels: ['From cy@example.test'], sourceApp: 'cy@example.test', verifierId: 'cy@example.test',
    somethingNew: 'cy@example.test', contributorEmail: 'cy@example.test', contributorName: 'Cy',
    discussLinks: [{ label: 'cy@example.test', href: 'https://x.example.test/?u=cy%40example.test&m=6' }],
  }),
];

test('signed out: no email address anywhere in the data', () => {
  const rows = contributionRows(upstream, { admin: false });
  assert.equal(rows.length, upstream.length);
  assert.doesNotMatch(JSON.stringify(rows), MAIL);
  assert.ok(rows.every((r) => !('contributorEmail' in r) && r.contributorName));
});

test('signed out: a name when there is one, else Participant, and one key per person', () => {
  const rows = contributionRows(upstream, { admin: false });
  assert.deepEqual(rows.map((r) => r.contributorName), ['Ada', 'Participant', 'Participant', 'Bo', 'Participant', 'Cy']);
  assert.equal(rows[0].contributorKey, rows[1].contributorKey);
  assert.equal(rows[2].contributorKey, rows[3].contributorKey);
  assert.equal(new Set(rows.map((r) => r.contributorKey)).size, 4);
});

test('links and counts still come through', () => {
  const rows = contributionRows(upstream, { admin: false });
  assert.equal(rows[0].discussLinks[0].href, 'https://book.example.test/viewer/dp01?canopiMsg=1');
  assert.deepEqual(contributionSummary({ contributorCount: 4, setsFiled: 6, dpsTouched: 1, threadsWithFiling: 0, owner: 'a@b.test' }),
    { contributorCount: 4, setsFiled: 6, dpsTouched: 1, threadsWithFiling: 0 });
});

test('admins still see who is who', () => {
  const rows = contributionRows(upstream, { admin: true });
  assert.equal(rows[0].contributorEmail, 'ada@example.test');
  assert.equal(rows[2].contributorName, 'bo@example.test');
});

test('an answer that is not a list is an empty page', () => {
  assert.deepEqual(contributionRows({ error: 'x' }, { admin: false }), []);
});
