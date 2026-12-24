// Version 1.1 steering to-do list (owner, 17 Dec 2026): Gov Hub's /api/doc/steering/v11/ answer, normalised and
// filtered for /steering. Glossary terms are told apart; "one approval from done" includes the steering stand-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actedItems,
  changeLabels,
  fullTextFromList,
  hasMore,
  isClipped,
  listHasWholeText,
  openingFilter,
  waitingOn,
  whatYouDid,
  yourCall,
  countFor,
  decideHref,
  filterTodo,
  isOneFromDone,
  normalizeV11Todo,
  parseFilter,
  progressText,
} from '../src/lib/v11-steering-core.ts';

const RAW = {
  frozen: false,
  freeze_at: '2026-12-22T20:00:00Z',
  votes_needed: 2,
  members: [{ name: 'Leandra Preston' }, { name: '' }],
  source: 'council',
  viewer_is_steering: true,
  documents: [
    {
      key: 'DP1', ml_number: 'ML-Draft-008', title: 'Federated Auth', kind: 'dp', workgroup_slug: 'dp1-wg',
      decided_by: 'co_editors', co_editor_count: 2,
      items: [
        { id: 'aaaaaaaa-1', kind: 'text', decided_by: 'co_editors', proposed_text: 'New text', co_editor_approvals: 1,
          co_editor_approvals_needed: 2, steering_can_complete: true, viewer_can_act: true },
        { id: 'bbbbbbbb-2', kind: 'glossary', decided_by: 'co_editors', original_text: '## Glossary',
          proposed_text: '**Overlay**: A layer.', co_editor_approvals: 0, co_editor_approvals_needed: 2 },
        { id: 'cccccccc-3', kind: 'mtp', decided_by: 'steering', steering_votes: 1, steering_votes_needed: 2,
          steering_state: 'one' },
        { kind: 'text' },
      ],
    },
    {
      key: 'Introduction', ml_number: 'ML-Draft-026', title: 'Introduction', kind: 'front_matter',
      decided_by: 'steering',
      items: [{ id: 'dddddddd-4', kind: 'weird', decided_by: 'steering', steering_state: 'none', steering_votes_needed: 2 }],
    },
    { key: 'Broken' },
  ],
  totals: { open: 4, kinds: { glossary: 1, mtp: 1, title: 0, text: 2 }, steering: 2, co_editors: 2, viewer_to_act: 1 },
};

test('normalises documents, items and totals; bad rows dropped, unknown kinds become text', () => {
  const todo = normalizeV11Todo(RAW);
  assert.equal(todo.documents.length, 2);
  assert.equal(todo.documents[0].items.length, 3);
  assert.equal(todo.documents[1].items[0].kind, 'text');
  assert.deepEqual(todo.members, ['Leandra Preston']);
  assert.equal(todo.viewerIsSteering, true);
  assert.equal(todo.totals.kinds.glossary, 1);
  assert.equal(normalizeV11Todo(null).documents.length, 0);
});

test('filters: glossary, one from done, front matter, waiting on me', () => {
  const todo = normalizeV11Todo(RAW);
  assert.deepEqual(filterTodo(todo, 'glossary').flatMap((d) => d.items.map((i) => i.id)), ['bbbbbbbb-2']);
  assert.deepEqual(filterTodo(todo, 'second').flatMap((d) => d.items.map((i) => i.id)), ['aaaaaaaa-1', 'cccccccc-3']);
  assert.deepEqual(filterTodo(todo, 'front').map((d) => d.key), ['Introduction']);
  assert.equal(countFor(todo, 'mine'), 1);
  assert.equal(countFor(todo, 'all'), 4);
  // glossary terms sort after the text changes in a document
  assert.equal(filterTodo(todo, 'all')[0].items.at(-1).kind, 'glossary');
  assert.equal(parseFilter('glossary'), 'glossary');
  assert.equal(parseFilter(['nope']), 'all');
});

test('links and progress text', () => {
  const todo = normalizeV11Todo(RAW);
  const [dp1, intro] = todo.documents;
  const [text, mtp, glossary] = [dp1.items[0], dp1.items[2], dp1.items[1]];
  assert.equal(decideHref(dp1, text), '/workgroups/dp1-wg?tab=review&proposal=aaaaaaaa-1');
  assert.equal(decideHref(dp1, glossary), '/workgroups/dp1-wg?tab=glossary&proposal=bbbbbbbb-2');
  assert.equal(decideHref(dp1, mtp), '/steering/ML-Draft-008');
  assert.equal(decideHref(intro, intro.items[0]), '/steering/ML-Draft-026');
  assert.equal(progressText(text), '1 of 2 co-editor approvals');
  assert.equal(progressText(mtp), '1 of 2 steering votes');
  assert.equal(isOneFromDone(glossary), false);
});

test('opens on what waits on somebody who decides; what they did is apart and says what it waits for', () => {
  const raw = structuredClone(RAW);
  Object.assign(raw.documents[0].items[1], { viewer_has_acted: true, viewer_decision: 'approve', co_editor_approvals: 1 });
  raw.documents[0].items[0].approved_by = ['Laura'];
  raw.viewer_finished = [{ id: 'eeeeeeee-5', ml_number: 'ML-Draft-008', document_title: 'Federated Auth', kind: 'text',
    proposed_text: 'Done text', viewer_decision: 'decline', status: 'declined' }, {}];
  const todo = normalizeV11Todo(raw);
  assert.equal(openingFilter(todo, undefined), 'mine');
  assert.equal(openingFilter(todo, 'all'), 'all');
  assert.equal(openingFilter(normalizeV11Todo({}), undefined), 'all'); // signed out, or decides nothing
  assert.equal(openingFilter(null, undefined), 'all');
  assert.deepEqual(actedItems(todo).map((x) => x.item.id), ['bbbbbbbb-2']);
  assert.equal(whatYouDid('approve'), 'You approved');
  assert.equal(waitingOn(actedItems(todo)[0].item), 'waiting for 1 more approval');
  assert.equal(yourCall(todo.documents[0].items[0]), 'Laura already approved. Yours is the last approval it needs.');
  assert.match(yourCall(todo.documents[0].items[2]), /One member has voted/);
  assert.equal(todo.viewerFinished.length, 1);
  assert.equal(todo.viewerFinished[0].text, 'Done text');
});

test('Show more: when it is offered, and when the text must be read in full first', () => {
  const clipped = `${'a'.repeat(599)}…`;
  assert.equal(isClipped(clipped), true);
  assert.equal(isClipped('Ends with a pause…'), false);
  const add = { kind: 'glossary', originalText: '## Glossary', proposedText: '**Overlay**: A layer.' };
  const edit = { ...add, originalText: '**Overlay**: Old.' };
  const removal = { ...edit, proposedText: '' };
  const text = { kind: 'text', originalText: 'Old', proposedText: 'New' };
  assert.deepEqual([add, edit, removal, text].map(hasMore), [false, true, false, true]);
  assert.equal(hasMore({ ...add, proposedText: `**Overlay**: ${'b'.repeat(300)}` }), true);
  assert.equal(listHasWholeText(edit), true);
  assert.equal(listHasWholeText({ ...add, proposedText: clipped }), false);
  assert.equal(listHasWholeText({ ...edit, rationale: 'Cut…' }), false);
  assert.equal(fullTextFromList({ ...edit, rationale: 'Clearer' }).rationale, 'Clearer');
  assert.equal(listHasWholeText(text), false); // its paragraphs may have been joined
  assert.deepEqual(changeLabels(fullTextFromList(add).changes[0]), { was: null, now: 'New term' });
  assert.deepEqual(changeLabels(fullTextFromList(edit).changes[0]), { was: 'Now', now: 'Proposed' });
  assert.deepEqual(changeLabels(fullTextFromList(removal).changes[0]), { was: 'Removes', now: null });
  assert.equal(changeLabels({ mode: 'insert_after', original: 'x', proposed: 'y' }).was, 'Goes in after this passage');
});
