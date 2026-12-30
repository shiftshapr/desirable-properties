// Editorial pass notes on proposal pads: shown only for the text they were written from, and an option pre-fills Revise.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editorialContext, includedOptions, optionDraft, optionRevision, pickEditorialNotes } from '../src/lib/pads/pad-editorial-core.ts';

const SEED = {
  model: 'claude-fable-5-2',
  generatedAt: '2026-12-08',
  items: {
    p1: {
      inputHash: 'aaaa',
      kind: 'conflict',
      conflicts: [{ with: 'DP4 §13.5', note: 'Sealing as immutable contradicts deletion that propagates.' }],
      fit: 'Fits the section.',
      options: [
        { id: 'a', type: 'narrow', title: 'Say what sealing prevents', why: 'Removes the contradiction.', text: 'New text.' },
        { id: 'b', type: 'nonsense', title: 'Advice only', why: 'No text.' },
        { id: '', type: 'narrow', title: 'Dropped', why: 'No id.' },
      ],
    },
    p2: { inputHash: 'bbbb', kind: 'conflict', conflicts: [], placement: 'Sits well after 7.4.' },
    p3: { inputHash: 'cccc', kind: 'clear' },
  },
};

test('notes show only while the proposal text is the one the pass read', () => {
  assert.equal(pickEditorialNotes(SEED, 'p1', 'zzzz'), null);
  assert.equal(pickEditorialNotes(SEED, 'nope', 'aaaa'), null);
  const n = pickEditorialNotes(SEED, 'p1', 'aaaa');
  assert.equal(n.kind, 'conflict');
  assert.equal(n.options.length, 2);
  assert.equal(n.options[1].type, 'other');
  assert.equal(n.model, 'claude-fable-5-2');
});

test('a conflict kind with no conflicts listed reads as clear, and an empty row shows nothing', () => {
  assert.equal(pickEditorialNotes(SEED, 'p2', 'bbbb').kind, 'clear');
  assert.equal(pickEditorialNotes(SEED, 'p3', 'cccc'), null);
});

test('an option pre-fills Revise: its text and a note, staying in place unless it names a passage', () => {
  const n = pickEditorialNotes(SEED, 'p1', 'aaaa');
  const d = optionDraft(n.options[0], { proposedText: 'Old text.' });
  assert.equal(d.text, 'New text.');
  assert.equal(d.passageIndex, -1);
  assert.match(d.note, /Say what sealing prevents\. Removes the contradiction\./);
  const moved = optionDraft({ id: 'm', type: 'move', title: 'Move', why: 'Better there.', passage: '## 9. Consent', mode: 'insert_after' }, { proposedText: 'Old text.' });
  assert.equal(moved.text, 'Old text.');
  assert.equal(moved.passageIndex, 0);
  assert.equal(moved.passage, '## 9. Consent');
});

test('the chat context lists conflicts and options', () => {
  const md = editorialContext(pickEditorialNotes(SEED, 'p1', 'aaaa'));
  assert.match(md, /Conflict with DP4 §13\.5/);
  assert.match(md, /Option \(Narrow it\): Say what sealing prevents/);
});

test('a proposal that fixes a contradiction keeps its own kind, and the chat context says so', () => {
  const seed = { items: { p: { inputHash: 'h', kind: 'resolves', conflicts: [{ with: 'DP7 §10.3', note: 'Two sections give different limits.' }] } } };
  const n = pickEditorialNotes(seed, 'p', 'h');
  assert.equal(n.kind, 'resolves');
  assert.match(editorialContext(n), /fixes a contradiction/);
  assert.doesNotMatch(editorialContext(n), /Conflict with/);
});

test('the bundled notes are well formed: every option has an id, a title and a reason', async () => {
  const { default: fs } = await import('node:fs');
  const bundled = JSON.parse(fs.readFileSync(new URL('../src/data/proposal-pad-editorial-notes.json', import.meta.url), 'utf8'));
  for (const [id, row] of Object.entries(bundled.items)) {
    assert.match(row.inputHash, /^[0-9a-f]{16}$/, id);
    assert.ok(['conflict', 'resolves', 'clear'].includes(row.kind), id);
    if (row.kind !== 'clear') assert.ok(row.conflicts?.length, id);
    for (const o of row.options || []) assert.ok(o.id && o.title && o.why, `${id} ${o.id}`);
  }
});

test('one press files the option text in its suggested place; advice without wording has nothing to file', () => {
  const base = { id: 'b', type: 'strengthen', title: 'Say it is a requirement', why: 'DP24 lists it.' };
  assert.deepEqual(optionRevision({ ...base, text: 'New.', passage: 'The tray paragraph.', mode: 'insert_after' }), {
    proposedText: 'New.', note: 'Say it is a requirement. DP24 lists it.', originalText: 'The tray paragraph.', patchMode: 'insert_after',
  });
  assert.deepEqual(Object.keys(optionRevision({ ...base, text: 'New.' })), ['proposedText', 'note']);
  assert.equal(optionRevision({ ...base, passage: 'Somewhere.' }), null);
});

test('an option says when it already includes another one in the same place', () => {
  const move = { id: 'a', type: 'move', title: 'Move', why: 'w', text: 'One.', passage: 'P', mode: 'insert_after' };
  const strong = { ...move, id: 'b', type: 'strengthen', text: 'One. Two.' };
  assert.deepEqual(includedOptions(strong, [move, strong]).map((o) => o.id), ['a']);
  assert.deepEqual(includedOptions(move, [move, strong]), []);
  assert.deepEqual(includedOptions(strong, [{ ...move, passage: 'Q' }, strong]), []);
});

test('an option for another chapter moves there, and needs a place in it', () => {
  const move = { id: 'a', type: 'move', title: 'Move it to DP24', why: 'It is about overlays.', text: 'New.', chapter: 'DP24', passage: 'The path.', mode: 'insert_after' };
  assert.deepEqual(optionRevision(move), {
    proposedText: 'New.', note: 'Move it to DP24. It is about overlays.', originalText: 'The path.', patchMode: 'insert_after', chapter: 'DP24',
  });
  assert.equal(optionRevision({ ...move, passage: undefined }), null);
});

test('the DP16 standards-venue proposal can be moved to DP24 with one press', async () => {
  const { default: fs } = await import('node:fs');
  const bundled = JSON.parse(fs.readFileSync(new URL('../src/data/proposal-pad-editorial-notes.json', import.meta.url), 'utf8'));
  const row = Object.entries(bundled.items).find(([id]) => id.startsWith('21fc9a86'))[1];
  assert.equal(optionRevision(row.options[0]).chapter, 'DP24');
});
