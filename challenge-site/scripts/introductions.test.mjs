// Member introductions (/people): the seed says only what people said, with no email addresses, and the rules that
// the page, the correction form and box2's job share.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  introProblems,
  mergeIntroductions,
  quoteFound,
  readIntroRequest,
  readOpsIntroInput,
  withUpdate,
} from '../src/lib/introductions-core.ts';

const seed = JSON.parse(readFileSync(new URL('../src/data/introductions.json', import.meta.url), 'utf8')).entries;
const transcripts = {
  'listening-2026-12-07': JSON.parse(readFileSync(new URL('../src/data/listening-2026-12-07-transcript.json', import.meta.url), 'utf8')),
  'listening-2026-12-14': JSON.parse(readFileSync(new URL('../src/data/listening-2026-12-14-transcript.json', import.meta.url), 'utf8')),
};
const newcomerNotes = JSON.parse(readFileSync(new URL('../src/data/newcomer-notes.json', import.meta.url), 'utf8'));
const spoken = (session, name) => {
  const tr = transcripts[session];
  if (!tr) return null;
  return tr.turns.filter((t) => t.speaker === name).map((t) => t.text).join('\n');
};

test('every seed introduction rests on the person\'s own words in the transcript', () => {
  assert.ok(seed.length >= 8);
  const problems = seed.flatMap((e) => introProblems(e, spoken));
  assert.deepEqual(problems, []);
});

test('each seed entry starts at one of that person\'s own turns', () => {
  for (const e of seed) {
    const turn = transcripts[e.session].turns.find((t) => t.t === e.t);
    assert.ok(turn, `${e.slug}: no turn at ${e.t}`);
    assert.equal(turn.speaker, e.name, `${e.slug}: turn at ${e.t} is ${turn.speaker}`);
  }
});

test('quotes are matched word for word, not loosely', () => {
  const said = 'I am a professor of gender studies, and I work on critical AI literacy.';
  assert.equal(quoteFound(said, 'professor of gender studies'), true);
  assert.equal(quoteFound(said, 'Professor of Gender Studies!'), true);
  assert.equal(quoteFound(said, 'professor of computer science'), false);
  assert.equal(quoteFound(said, 'I am'), false, 'too short to count');
});

test('an invented quote, an email address or an em dash is refused', () => {
  const e = { ...seed[0], quotes: ['I run a robotics company in Berlin'] };
  assert.match(introProblems(e, spoken).join(' '), /not in their own words/);
  assert.match(introProblems({ ...seed[0], intro: 'Write to gus@example.org' }).join(' '), /email/);
  assert.match(introProblems({ ...seed[0], intro: 'A builder — of pages.' }).join(' '), /em dash/);
});

test('someone else\'s words do not count as theirs', () => {
  const e = { ...seed[0], quotes: ['I am a professor of gender studies'] };
  assert.match(introProblems(e, spoken).join(' '), /not in their own words/);
});

test('stored entries replace seed ones and hidden ones leave the page', () => {
  const stored = [{ ...seed[1], intro: 'Corrected.' }, { ...seed[2], hidden: true }];
  const merged = mergeIntroductions(seed, stored);
  assert.equal(merged.find((e) => e.slug === seed[1].slug).intro, 'Corrected.');
  assert.equal(merged.some((e) => e.slug === seed[2].slug), false);
  assert.equal(mergeIntroductions(seed, stored, { includeHidden: true }).length, seed.length);
});

test('an update from the same session replaces the earlier one', () => {
  const u = { session: 'listening-2026-12-14', t: 500, text: 'Started a new class.', quotes: ['started a new class'] };
  const once = withUpdate(seed[0], u);
  const twice = withUpdate(once, { ...u, text: 'Started a new class on AI.' });
  assert.equal(twice.updates.length, 1);
  assert.equal(twice.updates[0].text, 'Started a new class on AI.');
});

test('the correction form needs a known entry and something to change', () => {
  const slugs = seed.map((e) => e.slug);
  assert.equal(readIntroRequest({ slug: 'nobody', kind: 'remove' }, slugs).ok, false);
  assert.equal(readIntroRequest({ slug: slugs[0], kind: 'correct' }, slugs).error, 'no_change');
  const r = readIntroRequest({ slug: slugs[0], kind: 'remove', proposed: 'ignored' }, slugs);
  assert.equal(r.ok, true);
  assert.equal(r.value.proposed, '');
  assert.equal(readIntroRequest({ slug: slugs[0], kind: 'remove', website: 'x' }, slugs).bot, true);
});

test('the job may add a new person or an update, never a duplicate or an unsourced one', () => {
  const slugs = seed.map((e) => e.slug);
  const entry = { name: 'Ada Lovelace', intro: 'Ada writes notes on engines.', quotes: ['I write notes on engines'], session: 'listening-2026-12-14', t: 420 };
  const add = readOpsIntroInput({ action: 'add', entry }, slugs);
  assert.equal(add.ok, true);
  assert.equal(add.entry.slug, 'ada-lovelace');
  assert.equal(readOpsIntroInput({ action: 'add', entry: { ...entry, quotes: [] } }, slugs).ok, false);
  assert.equal(readOpsIntroInput({ action: 'add', entry: { ...entry, name: seed[0].name } }, slugs).ok, false);
  const upd = readOpsIntroInput(
    { action: 'update', slug: slugs[0], update: { session: 'listening-2026-12-14', t: 600, text: 'Launched the page.', quotes: ['launched the page'] } },
    slugs,
  );
  assert.equal(upd.ok, true);
  assert.equal(readOpsIntroInput({ action: 'update', slug: 'nobody', update: {} }, slugs).ok, false);
});

import { applyConfirmedRequest, cleanContactEmail } from '../src/lib/introductions-core.ts';

test('a confirmed removal hides the entry; a confirmed correction uses the person\'s own text', () => {
  assert.equal(applyConfirmedRequest(seed[0], { kind: 'remove', proposed: '' }).hidden, true);
  assert.equal(applyConfirmedRequest(seed[0], { kind: 'correct', proposed: 'Gustavo builds pages.' }).intro, 'Gustavo builds pages.');
  assert.equal(applyConfirmedRequest(seed[0], { kind: 'correct', proposed: '' }), null, 'a note only waits for an admin');
  assert.equal(applyConfirmedRequest(seed[0], { kind: 'correct', proposed: 'Write to me at g@example.org' }), null);
});

test('only real addresses are kept as confirm addresses', () => {
  assert.equal(cleanContactEmail(' Ada@Example.ORG '), 'ada@example.org');
  assert.equal(cleanContactEmail('not an address'), null);
  assert.equal(cleanContactEmail(''), null);
});

test('every newcomer note quotes the speaker\'s own turn at its time', () => {
  const notes = newcomerNotes.groups.flatMap((g) => g.notes);
  assert.ok(notes.length >= 5);
  for (const n of notes) {
    const turn = transcripts[n.session]?.turns.find((t) => t.t === n.t);
    assert.ok(turn, `${n.speaker} ${n.t}: no turn`);
    assert.equal(turn.speaker, n.speaker, `${n.t}: turn is ${turn.speaker}`);
    assert.ok(quoteFound(turn.text, n.quote), `${n.speaker} ${n.t}: quote not in their words: ${n.quote}`);
    assert.equal(/\u2014/.test(n.text), false, 'no em dash');
    assert.equal(/@/.test(n.text), false, 'no email');
  }
});
