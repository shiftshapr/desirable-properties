// Session records: one /events/[slug] page renders every listening session from its record, and the generator
// writes the record from the transcript, the draft and the notes.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  buildSessionRecord,
  builtFromLine,
  conceptVisualProblems,
  danglingTimestamps,
  longDateLabel,
  parseRecordNotes,
  serializeSessionRecord,
  speakersFromTranscript,
} from '../src/lib/sessions/session-record.ts';
import { registrySource } from './generate-session-record.mjs';

const SITE = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, SITE), 'utf8');
const readJson = (p) => JSON.parse(read(p));
const DATES = readdirSync(new URL('src/data/sessions/', SITE))
  .map((f) => /^(\d{4}-\d{2}-\d{2})-record\.json$/.exec(f)?.[1])
  .filter(Boolean)
  .sort();

test('every record regenerates to itself from its transcript and draft (the files are generator output)', () => {
  assert.deepEqual(DATES, ['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21']);
  for (const date of DATES) {
    const existing = readJson(`src/data/sessions/${date}-record.json`);
    const transcript = readJson(`src/data/listening-${date}-transcript.json`);
    const draft = readJson(`src/data/sessions/${date}-draft.json`);
    const again = buildSessionRecord({ slug: existing.slug, date, transcript, draft, existing });
    assert.equal(serializeSessionRecord(again), read(`src/data/sessions/${date}-record.json`), date);
    assert.deepEqual(existing.decisions, draft.decisions.map((d) => d.title), `${date}: decisions are the draft's titles`);
    for (const text of [...existing.summary, ...existing.decided, ...existing.followUps, ...existing.openQuestions]) {
      assert.deepEqual(danglingTimestamps(text, transcript.turns), [], text.slice(0, 60));
    }
  }
});

test('records.ts lists every record, and is what the generator writes', () => {
  assert.equal(read('src/data/sessions/records.ts'), registrySource());
});

test('each record has its occurrence and a page at /events/<slug>; the hand-made pages are gone', async () => {
  const { SESSION_OCCURRENCES } = await import('../src/data/sessions/occurrences.ts');
  const { DP_ROUNDUP_EVENTS } = await import('../src/lib/dp-roundups.ts');
  for (const date of DATES) {
    const r = readJson(`src/data/sessions/${date}-record.json`);
    const occ = SESSION_OCCURRENCES.find((o) => o.slug === r.slug);
    assert.ok(occ, `${r.slug} has an occurrence`);
    assert.equal(occ.date, r.date);
    const entry = DP_ROUNDUP_EVENTS.find((e) => e.date === r.date);
    assert.equal(entry?.pageHref, `/events/${r.slug}`);
    assert.equal(entry?.lumaUrl, r.lumaUrl);
    assert.ok(!existsSync(new URL(`src/app/events/${r.slug}`, SITE)), `a static ${r.slug} folder would shadow /events/[slug]`);
    assert.equal(r.dateLabel, longDateLabel(r.date));
  }
  assert.ok(existsSync(new URL('src/app/events/[slug]/page.tsx', SITE)));
});

test('speakers from the transcript: host first, "Speaker unclear" folded into one line', () => {
  const turns = [
    { id: 't-1', t: 1, speaker: 'Leandra Preston', text: 'a' },
    { id: 't-2', t: 2, speaker: 'Speaker unclear', text: 'b' },
    { id: 't-3', t: 3, speaker: 'Daveed Benjamin', text: 'c' },
    { id: 't-4', t: 4, speaker: 'Leandra Preston', text: 'd' },
  ];
  assert.deepEqual(speakersFromTranscript(turns), [
    'Daveed Benjamin (host)',
    'Leandra Preston',
    'speakers not identified (marked “Speaker unclear”)',
  ]);
});

test('Markdown notes: keys, sections, continued bullets; unknown keys and stray lines are refused', () => {
  const notes = parseRecordNotes(`description: One line.
transcript source: From the recording.
open: summary, transcript

## Summary
- First (00:00:05).
  Continued.
- Second.

## Follow-ups
- Someone: do a thing.
`);
  assert.deepEqual(notes, {
    description: 'One line.',
    transcriptSource: 'From the recording.',
    open: { summary: true, decided: false, transcript: true },
    summary: ['First (00:00:05). Continued.', 'Second.'],
    followUps: ['Someone: do a thing.'],
  });
  assert.throws(() => parseRecordNotes('colour: blue'), /unknown key/);
  assert.throws(() => parseRecordNotes('## Summary\nnot a bullet'), /must be a "- " bullet/);
  assert.throws(() => parseRecordNotes('## Gossip\n- x'), /unknown section/);
});

test('a new session: the generator writes a record and registers it from a transcript, a draft and notes', async () => {
  // A throwaway copy of the folder layout, so the real data is not touched.
  const dir = mkdtempSync(path.join(os.tmpdir(), 'session-record-'));
  const sessions = path.join(dir, 'sessions');
  mkdirSync(sessions);
  const transcript = {
    duration: 5400,
    sections: [{ t: 0, title: 'Opening' }],
    turns: [
      { id: 't-0', t: 0, speaker: 'Daveed Benjamin', text: 'Welcome.' },
      { id: 't-90', t: 90, speaker: 'Renad Baomar', text: 'A proposal.' },
    ],
  };
  const draft = { decisions: [{ n: 1, title: 'Should we do the thing?' }], ballot: { questions: [{ n: 1, question: 'Do the thing?' }] } };
  writeFileSync(path.join(dir, 'listening-2026-12-07-transcript.json'), JSON.stringify(transcript));
  writeFileSync(path.join(sessions, '2026-12-07-draft.json'), JSON.stringify(draft));
  const notes = parseRecordNotes('description: Third session.\n## Summary\n- A proposal (00:01:30).\n');
  const record = buildSessionRecord({
    slug: 'listening-2026-12-07',
    date: '2026-12-07',
    transcript,
    draft,
    notes,
    schedule: { lumaUrl: 'https://luma.com/ihn1dfw9' },
  });
  assert.equal(record.dateLabel, 'Monday 7 December 2026');
  assert.equal(record.reviewDocTitle, 'DP listening session, 7 December');
  assert.deepEqual(record.decisions, ['Should we do the thing?']);
  assert.deepEqual(record.speakers, ['Daveed Benjamin (host)', 'Renad Baomar']);
  assert.deepEqual(record.summary, ['A proposal (00:01:30).']);
  assert.equal(record.lumaUrl, 'https://luma.com/ihn1dfw9');
  assert.match(record.transcriptNote, /\(90 minutes\)/);
  // Re-running without notes keeps the authored fields.
  const again = buildSessionRecord({ slug: record.slug, date: record.date, transcript, draft, existing: record });
  assert.deepEqual(again, record);
  writeFileSync(path.join(sessions, '2026-12-07-record.json'), serializeSessionRecord(record));
  const registry = registrySource(sessions);
  assert.match(registry, /import record_2026_12_07 from '@\/data\/sessions\/2026-12-07-record\.json';/);
  assert.match(registry, /'listening-2026-12-07': \{ record: record_2026_12_07 as SessionRecord, transcript: transcript_2026_12_07 as TranscriptFile, draft: draft_2026_12_07/);
});

test('a timestamp before the first transcript turn is refused', () => {
  const transcript = { sections: [], turns: [{ id: 't-60', t: 60, speaker: 'A', text: 'x' }] };
  assert.throws(
    () => buildSessionRecord({ slug: 's', date: '2026-12-07', transcript, draft: null, notes: { summary: ['Early (00:00:10).'] } }),
    /00:00:10/,
  );
});

// Concept visuals: figures in the food-1 visual lexicon that sit inside the meeting summary.
const T = { duration: 600, sections: [], turns: [{ id: 't1', t: 10, speaker: 'A', text: 'hi' }] };
const visual = (over = {}) => ({
  id: 'rights-chain',
  afterSummary: 1,
  eyebrow: 'A Rights chapter',
  heading: 'From a right to running code',
  caption: 'Proposed at 00:00:30.',
  alt: 'A chain: a right, the properties, requirements, decision records, code.',
  figure: { form: 'flow', steps: ['A right', 'Desirable Properties', 'Code'] },
  ...over,
});

test('visuals: every record carries a list, and the 30 November pad has concept figures in every summary position it names', () => {
  for (const date of DATES) {
    const r = readJson(`src/data/sessions/${date}-record.json`);
    assert.ok(Array.isArray(r.visuals), `${date}: visuals is a list`);
    for (const v of r.visuals) assert.deepEqual(conceptVisualProblems(v, r.summary.length), [], `${date} ${v.id}`);
  }
  const nov30 = readJson('src/data/sessions/2026-11-30-record.json');
  assert.ok(nov30.visuals.length >= 4, 'the sample pad has visuals');
  assert.equal(new Set(nov30.visuals.map((v) => v.id)).size, nov30.visuals.length, 'ids are unique');
});

test('visuals: a valid figure builds; a bad position, form, size or em dash is refused', () => {
  const base = { slug: 'listening-2026-12-07', date: '2026-12-07', transcript: T, draft: null };
  const ok = buildSessionRecord({ ...base, notes: { summary: ['One (00:00:20).'], visuals: [visual()] } });
  assert.equal(ok.visuals[0].id, 'rights-chain');
  const refuse = (v, re) =>
    assert.throws(() => buildSessionRecord({ ...base, notes: { summary: ['One.'], visuals: [v] } }), re);
  refuse(visual({ afterSummary: 2 }), /afterSummary/);
  refuse(visual({ id: 'Not A Slug' }), /slug/);
  refuse(visual({ figure: { form: 'pie' } }), /form must be one of/);
  refuse(visual({ figure: { form: 'flow', steps: ['only one'] } }), /2 to 9 steps/);
  refuse(visual({ figure: { form: 'growth', stages: [{ count: 100, label: 'a' }, { count: 1, label: 'b' }] } }), /rising/);
  refuse(visual({ figure: { form: 'rings', rings: [{ label: 'You' }] } }), /2 to 5 rings/);
  refuse(visual({ figure: { form: 'ladder', rungs: [{ level: 'Easy', bars: 1, items: ['x'], start: true }, { level: 'Hard', bars: 4, items: ['y'] }] } }), /bars 1, 2 or 3/);
  refuse(visual({ figure: { form: 'timeline', steps: [{ when: 'a', title: 'a', state: 'soon' }, { when: 'b', title: 'b', state: 'done' }] } }), /state/);
  refuse(visual({ figure: { form: 'contrast', left: { title: 'A', items: [] }, right: { title: 'B', items: ['x'] } } }), /each side/);
  refuse(visual({ heading: 'A \u2014 B' }), /em dash/);
  refuse(visual({ alt: '' }), /alt is required/);
  refuse(visual({ caption: 'Said at 00:00:01.' }), /visual captions/);
});

test('visuals in Markdown notes: one fenced JSON array under "## Visuals"', () => {
  const md = ['description: d', '', '## Summary', '- One.', '', '## Visuals', '```json', JSON.stringify([visual()], null, 2), '```', '', '## Open questions', '- Q?'].join('\n');
  const notes = parseRecordNotes(md);
  assert.equal(notes.visuals.length, 1);
  assert.equal(notes.visuals[0].figure.form, 'flow');
  assert.deepEqual(notes.openQuestions, ['Q?']);
  assert.throws(() => parseRecordNotes('## Visuals\n- not json'), /fenced array/);
  assert.throws(() => parseRecordNotes('## Visuals\n```json\n{"a":1}\n```'), /JSON array/);
});

// Built from (Jiahui Miao's proposal, adopted by the owner on 21 Dec 2026): each record says which channels it was
// built from, and marks a channel that was open but not read.
test('built from: notes parse, the header line reads well, and from 21 December an empty list is refused', () => {
  const notes = parseRecordNotes(
    ['## Built from', '- Zoom transcript | read', '- the Zoom chat | not-read', '- Ana’s written input | added-later | added on 22 December'].join('\n'),
  );
  assert.deepEqual(notes.builtFrom, [
    { channel: 'Zoom transcript', status: 'read' },
    { channel: 'the Zoom chat', status: 'not-read' },
    { channel: 'Ana’s written input', status: 'added-later', note: 'added on 22 December' },
  ]);
  assert.equal(
    builtFromLine(notes.builtFrom),
    'Built from Zoom transcript. Open but not read: the Zoom chat. Added after the first draft: Ana’s written input (added on 22 December).',
  );
  assert.throws(() => parseRecordNotes('## Built from\n- Zoom chat | skimmed'), /status must be/);
  assert.throws(() => buildSessionRecord({ slug: 's', date: '2026-12-21', transcript: T, draft: null }), /built from/);
  assert.ok(buildSessionRecord({ slug: 's', date: '2026-12-21', transcript: T, draft: null, notes }).builtFrom.length === 3);
  assert.deepEqual(buildSessionRecord({ slug: 's', date: '2026-12-14', transcript: T, draft: null }).builtFrom, []);
});

test('built from: the 14 December record names its channels, with the written input added later', () => {
  const r = readJson('src/data/sessions/2026-12-14-record.json');
  assert.deepEqual(r.builtFrom.map((c) => c.status), ['read', 'read', 'read', 'added-later']);
  assert.match(builtFromLine(r.builtFrom), /Added after the first draft: Jiahui Miao’s written input/);
});
