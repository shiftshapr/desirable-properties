// Version 1.1 front-matter review (owner, 11 Dec 2026): the council as steering committee reviews front matter,
// the Contents included. Gov Hub's /api/doc/steering/front-matter/ answer, normalised for /steering/v1-1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAckRequests, normalizeFrontMatter, railForKey, sortFrontMatter } from '../src/lib/v11-front-matter-core.ts';
import { FRONT_MATTER } from '../src/lib/dp-steering.ts';

test('Gov Hub list: book order, Contents with its rail, members as names, bad rows dropped', () => {
  const out = normalizeFrontMatter({
    documents: [
      { key: 'Contents', ml_number: 'ML-Draft-059', title: 'Contents', open: 2 },
      { key: 'Introduction', ml_number: 'ml-draft-26', title: 'The Desirable Properties of a Meta-Layer', open: 1 },
      { key: 'Cover', ml_number: 'ML-Draft-033', title: 'The Layered Web', open: 0 },
      { key: 'Foreword', ml_number: 'ML-Draft-057', title: 'Foreword by Vint Cerf' },
      { key: 'Broken', ml_number: 'not-an-ml' },
    ],
    members: [{ name: 'Leandra Preston' }, { name: '' }, { name: 'Renad Baomar' }],
    source: 'council',
    votes_needed: 2,
    viewer_is_steering: true,
  });
  assert.deepEqual(out.documents.map((d) => d.key), ['Cover', 'Foreword', 'Introduction', 'Contents']);
  assert.equal(out.documents[2].mlNumber, 'ML-Draft-026');
  assert.equal(out.documents[3].rail, 'contents');
  assert.equal(out.documents[3].open, 2);
  assert.equal(out.documents[1].open, 0);
  assert.deepEqual(out.members, ['Leandra Preston', 'Renad Baomar']);
  assert.equal(out.source, 'council');
  assert.equal(out.viewerIsSteering, true);
});

test('an empty or unknown answer is safe', () => {
  const out = normalizeFrontMatter({});
  assert.deepEqual(out.documents, []);
  assert.equal(out.source, null);
  assert.equal(out.votesNeeded, 2);
  assert.equal(out.viewerIsSteering, false);
});

test('rails and order', () => {
  assert.equal(railForKey('Introduction'), 'ml-draft-026');
  assert.equal(railForKey('Applications'), 'applications');
  assert.equal(railForKey('Nope'), null);
  assert.deepEqual(sortFrontMatter([{ key: 'X' }, { key: 'Contents' }, { key: 'Cover' }]).map((d) => d.key), ['Cover', 'Contents', 'X']);
  assert.deepEqual(sortFrontMatter([{ key: 'Applications' }, { key: 'Contents' }, { key: 'Introduction' }]).map((d) => d.key), ['Introduction', 'Contents', 'Applications']);
});

test('static fallback includes the Foreword with its rail', () => {
  const foreword = FRONT_MATTER.find((f) => f.title === 'Foreword');
  assert.ok(foreword);
  assert.equal(foreword.rail, 'foreword');
});

test('Acknowledgements form requests: steering only, open statuses, unsafe links dropped', () => {
  assert.equal(normalizeAckRequests({ ok: true, viewer_can_review: false }), null);
  assert.equal(normalizeAckRequests({ ok: false, error: 'auth_required' }), null);
  assert.equal(normalizeAckRequests(null), null);
  const out = normalizeAckRequests({
    ok: true,
    viewer_can_review: true,
    review_path: '/dp/acknowledgements/requests/',
    items: [
      {
        id: 'a1', reference: 'ACK-WXEPX5', kind_label: 'Correct how my name appears', status: 'accepted',
        requested_name: 'Saramiris Pascual', current_name: 'Sara Pascual', call_for_input: 'First Call for Input (2024)',
        contribution: 'Founding group', contribution_url: 'https://docs.google.com/x', next_step: 'File a patch',
      },
      { id: 'a2', reference: 'ACK-B', status: 'new', contribution_url: 'javascript:alert(1)' },
      { id: 'a3', reference: 'ACK-C', status: 'declined' },
      { reference: 'ACK-D', status: 'new' },
    ],
  });
  assert.deepEqual(out.items.map((i) => i.reference), ['ACK-WXEPX5', 'ACK-B']);
  assert.equal(out.items[0].requestedName, 'Saramiris Pascual');
  assert.equal(out.items[0].contributionUrl, 'https://docs.google.com/x');
  assert.equal(out.items[1].contributionUrl, null);
  assert.equal(out.items[1].kindLabel, 'Change request');
  assert.equal(out.reviewPath, '/dp/acknowledgements/requests/');
});

test('A settled acknowledgements request is a record: what was done and the note, no next step', () => {
  const item = { id: 'a1', reference: 'ACK-A', next_step: 'File a patch' };
  const outcome = { done: ['Moved up.', 3], note: 'Active from the start.', published: false };
  const read = (over) => normalizeAckRequests({ ok: true, viewer_can_review: true, items: [{ ...item, ...over }] }).items;
  for (const status of ['accepted', 'done']) {
    const [r] = read({ status, outcome });
    assert.deepEqual(r.outcome, { done: ['Moved up.'], note: 'Active from the start.', published: false });
    assert.equal(r.nextStep, null);
  }
  assert.deepEqual(read({ status: 'done' }), []);
  const [open] = read({ status: 'accepted' });
  assert.equal(open.outcome, null);
  assert.equal(open.nextStep, 'File a patch');
});
