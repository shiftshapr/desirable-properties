// Notes to the next meeting: anyone (signed in or not) sends a note, named or anonymous, to be read aloud or posted
// in chat; light spam filtering with no approval step; the sender takes it back with their token; the host ticks it
// off or hides spam with a reason; notes close when the meeting ENDS (so they work during it).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  handleNotesGet,
  handleNotesPost,
  nextNoteTarget,
  noteFingerprint,
  parseNote,
  parseNoteName,
  spamReason,
  toPublicNotes,
} from '../src/lib/meeting-notes/core.ts';

const S14 = { date: '2026-12-14', title: 'Bridges', startsAt: '2026-12-14T18:00:00Z', endsAt: '2026-12-14T19:30:00Z', href: '/events/listening-2026-12-14' };
const S21 = { date: '2026-12-21', title: 'Retrospective', startsAt: '2026-12-21T18:00:00Z', endsAt: '2026-12-21T19:30:00Z', href: '/send-a-note' };
const BEFORE = () => new Date('2026-12-15T12:00:00Z');
const DURING = () => new Date('2026-12-21T18:45:00Z');
const AFTER = () => new Date('2026-12-21T19:30:01Z');
const DAVEED = { userId: 'u-daveed', displayName: 'Daveed Benjamin', email: 'host@example.org' };
const READER = { userId: 'u-reader', displayName: 'Ana Reader', email: 'ana@example.org' };

function fakeDeps(viewer = () => null, now = BEFORE) {
  const rows = [];
  let n = 0;
  const hits = new Map();
  const open = (s) => now().getTime() < Date.parse(s.endsAt);
  const find = (s, id) => rows.find((r) => r.id === id && r.session_date === s.date);
  return {
    store: rows,
    logs: [],
    readSession: async () => viewer(),
    targets: () => [S14, S21],
    hostFor: (v) => (v.userId === DAVEED.userId ? { userId: v.userId, name: 'Daveed Benjamin' } : null),
    rows: async (date) => rows.filter((r) => r.session_date === date),
    add: async (s, note) => {
      if (!open(s)) return { ok: false, code: 'closed' };
      if (rows.some((r) => r.session_date === s.date && !r.removed_at && r.fingerprint === note.fingerprint)) return { ok: false, code: 'duplicate' };
      const id = `00000000-0000-0000-0000-${String(++n).padStart(12, '0')}`;
      rows.push({
        id, session_date: s.date, name: note.name, body: note.text, mode: note.mode, user_id: note.userId, fingerprint: note.fingerprint,
        token: `tok-${n}`, created_at: new Date(Date.parse('2026-12-15T12:00:00Z') + n * 1000).toISOString(),
        removed_at: null, hidden_at: null, hidden_by_name: null, hidden_reason: null, done_at: null, done_by_name: null,
      });
      return { ok: true, id, removeToken: `tok-${n}` };
    },
    remove: async (s, id, token) => {
      const r = find(s, id);
      if (!r || r.removed_at) return { ok: false, code: 'not_found' };
      if (r.token !== token) return { ok: false, code: 'bad_token' };
      if (!open(s)) return { ok: false, code: 'closed' };
      r.removed_at = now().toISOString();
      return { ok: true };
    },
    markDone: async (s, h, id, on) => {
      const r = find(s, id);
      if (!r) return { ok: false, code: 'not_found' };
      if (Boolean(r.done_at) === on) return { ok: false, code: 'already' };
      r.done_at = on ? now().toISOString() : null;
      r.done_by_name = on ? h.name : null;
      return { ok: true };
    },
    hide: async (s, h, id, reason) => {
      const r = find(s, id);
      if (!r) return { ok: false, code: 'not_found' };
      r.hidden_at = now().toISOString();
      r.hidden_by_name = h.name;
      r.hidden_reason = reason;
      return { ok: true };
    },
    allowHit: (key, max) => {
      const c = (hits.get(key) ?? 0) + 1;
      hits.set(key, c);
      return c <= max;
    },
    addressKey: () => 'addr-1',
    log(msg) { this.logs.push(msg); },
    now,
  };
}

const post = (body) => new Request('http://x/api/sessions/notes/next', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const get = () => new Request('http://x/api/sessions/notes/next');
const note = (over = {}) => ({ action: 'add', body: 'Sorry I will miss it. Please ask how the bridge handles consent.', mode: 'read', name: '', website: '', elapsedMs: 9000, ...over });

test('the next note target is the earliest session that has not ENDED (so notes work during the meeting)', () => {
  assert.equal(nextNoteTarget([S21, S14], new Date('2026-12-14T19:00:00Z')).date, '2026-12-14', 'still live: notes go to it');
  assert.equal(nextNoteTarget([S21, S14], new Date('2026-12-14T19:30:00Z')).date, '2026-12-21');
  assert.equal(nextNoteTarget([S14], new Date('2026-12-15T00:00:00Z')), null);
});

test('names are optional (anonymous) but must look like a name when given', () => {
  assert.deepEqual(parseNoteName(''), { ok: true, name: null });
  assert.deepEqual(parseNoteName('  '), { ok: true, name: null });
  assert.deepEqual(parseNoteName(' Ana  Reader '), { ok: true, name: 'Ana Reader' });
  for (const bad of ['ana@example.org', '@ana', 'https://spam.example', '12345678', 'x']) assert.equal(parseNoteName(bad).ok, false, bad);
});

test('a note needs text and a choice of read aloud or post in chat', () => {
  assert.equal(parseNote({ body: 'hi', mode: 'read' }).ok, false);
  assert.equal(parseNote({ body: 'A real note here', mode: 'shout' }).ok, false);
  assert.equal(parseNote({ body: 'x'.repeat(1501), mode: 'chat' }).ok, false);
  const ok = parseNote({ body: 'A real note here', mode: 'chat', name: '' });
  assert.deepEqual(ok, { ok: true, name: null, text: 'A real note here', mode: 'chat' });
});

test('spam filter: honeypot, too fast, too many links, markup, no words; a plain note passes', () => {
  const plain = 'Please read this: see https://example.org for the idea.';
  assert.equal(spamReason(plain, { honeypot: '', elapsedMs: 9000 }), null);
  assert.equal(spamReason(plain, { honeypot: 'http://bot', elapsedMs: 9000 }), 'honeypot');
  assert.equal(spamReason(plain, { honeypot: '', elapsedMs: 500 }), 'too_fast');
  assert.equal(spamReason(plain, { honeypot: '' }), 'too_fast');
  assert.equal(spamReason('a http://a.b http://c.d www.e.f', { elapsedMs: 9000 }), 'links');
  assert.equal(spamReason('buy <a href="x">now</a>', { elapsedMs: 9000 }), 'markup');
  assert.equal(spamReason('[url=x]cheap[/url]', { elapsedMs: 9000 }), 'markup');
  assert.equal(spamReason('!!!! 1234 ????', { elapsedMs: 9000 }), 'no_words');
});

test('signed out, anonymous: the note is stored and listed at once, with no approval step', async () => {
  const deps = fakeDeps();
  const res = await handleNotesPost(post(note()), 'next', deps);
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.session.date, '2026-12-21', '"next" after the 14 Dec meeting is 21 Dec');
  assert.equal(j.notes.length, 1);
  assert.equal(j.notes[0].name, null, 'anonymous');
  assert.equal(j.notes[0].mode, 'read');
  assert.equal(j.notes[0].status, 'waiting');
  assert.ok(j.sent.id && j.sent.removeToken, 'the browser gets a token to take it back');
  assert.equal(deps.store[0].user_id, null);
});

test('a bot (honeypot or instant submit) gets a normal-looking answer and nothing is stored', async () => {
  const deps = fakeDeps();
  for (const over of [{ website: 'http://cheap.example' }, { elapsedMs: 200 }]) {
    const res = await handleNotesPost(post(note(over)), 'next', deps);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).sent.id, null);
  }
  assert.equal(deps.store.length, 0);
  assert.equal(deps.logs.length, 2);
});

test('links-heavy or markup notes are refused with a reason; repeats are refused', async () => {
  const deps = fakeDeps();
  assert.equal((await handleNotesPost(post(note({ body: 'go http://a.b http://c.d http://e.f now' })), 'next', deps)).status, 400);
  assert.equal((await handleNotesPost(post(note()), 'next', deps)).status, 200);
  const again = await handleNotesPost(post(note({ body: 'sorry, I will MISS it. Please ask how the bridge handles consent!!' })), 'next', deps);
  assert.equal(again.status, 409);
  assert.equal((await again.json()).code, 'duplicate');
});

test('per-address limit: 3 notes in 10 minutes', async () => {
  const deps = fakeDeps();
  for (let i = 0; i < 3; i++) assert.equal((await handleNotesPost(post(note({ body: `Note number ${'abc'[i]} from me` })), 'next', deps)).status, 200);
  assert.equal((await handleNotesPost(post(note({ body: 'Note number d from me' })), 'next', deps)).status, 429);
});

test('the sender can take it back only with their token; others cannot', async () => {
  const deps = fakeDeps();
  const { sent } = await (await handleNotesPost(post(note({ name: 'Ana Reader' })), 'next', deps)).json();
  assert.equal((await handleNotesPost(post({ action: 'remove', id: sent.id, token: 'wrong' }), 'next', deps)).status, 403);
  const ok = await handleNotesPost(post({ action: 'remove', id: sent.id, token: sent.removeToken }), 'next', deps);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).notes.length, 0, 'removed notes leave the list');
});

test('only the host can tick a note off or hide it; hidden notes keep a public reason and lose their text', async () => {
  let who = null;
  const deps = fakeDeps(() => who);
  const { sent } = await (await handleNotesPost(post(note({ mode: 'chat', name: 'Ana Reader' })), 'next', deps)).json();
  who = READER;
  assert.equal((await handleNotesPost(post({ action: 'done', id: sent.id }), 'next', deps)).status, 403);
  who = DAVEED;
  const done = await (await handleNotesPost(post({ action: 'done', id: sent.id }), 'next', deps)).json();
  assert.equal(done.viewer.host, true);
  assert.equal(done.notes[0].status, 'done');
  assert.equal(done.notes[0].done.by, 'Daveed Benjamin');
  assert.equal((await handleNotesPost(post({ action: 'hide', id: sent.id, reason: 'x' }), 'next', deps)).status, 400, 'reason too short');
  const hid = await (await handleNotesPost(post({ action: 'hide', id: sent.id, reason: 'Advertising, not a note' }), 'next', deps)).json();
  assert.equal(hid.notes[0].status, 'hidden');
  assert.equal(hid.notes[0].body, '');
  assert.equal(hid.notes[0].name, null);
  assert.equal(hid.notes[0].hidden.reason, 'Advertising, not a note');
});

test('notes are accepted during the meeting and closed once it ends', async () => {
  const during = fakeDeps(() => null, DURING);
  const r = await (await handleNotesPost(post(note()), 'next', during)).json();
  assert.equal(r.live, true);
  assert.equal(r.session.date, '2026-12-21');
  const after = fakeDeps(() => null, AFTER);
  assert.equal((await handleNotesPost(post(note()), '2026-12-21', after)).status, 409);
  assert.equal((await handleNotesGet(get(), 'next', after)).status, 404, 'no later session planned');
});

test('GET is public (the deck job reads it) and needs JSON on POST', async () => {
  const deps = fakeDeps();
  await handleNotesPost(post(note()), 'next', deps);
  const j = await (await handleNotesGet(get(), '2026-12-21', deps)).json();
  assert.equal(j.notes.length, 1);
  assert.equal(j.viewer.host, false);
  const form = new Request('http://x', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'x' });
  assert.equal((await handleNotesPost(form, 'next', deps)).status, 415);
});

test('fingerprint and public view helpers', () => {
  assert.equal(noteFingerprint('Hello,   World!'), noteFingerprint('hello world'));
  const v = toPublicNotes([{ id: 'a', session_date: 'd', name: null, body: 'b', mode: 'read', user_id: null, created_at: '2026-12-15T00:00:00Z', removed_at: '2026-12-15T01:00:00Z', hidden_at: null, hidden_by_name: null, hidden_reason: null, done_at: null, done_by_name: null }]);
  assert.equal(v.length, 0);
});

// Daveed, 20 Dec 2026: notes go into their session's pad (page) with replies; replies stay open after the meeting.
function withReplies(deps) {
  const replies = [];
  let n = 0;
  deps.replies = replies;
  deps.replyRows = async (date) => replies.filter((r) => r.session_date === date);
  deps.addReply = async (s, noteId, r) => {
    const note = deps.store.find((x) => x.id === noteId && x.session_date === s.date && !x.removed_at && !x.hidden_at);
    if (!note) return { ok: false, code: 'not_found' };
    if (replies.some((x) => x.note_id === noteId && !x.removed_at && x.fingerprint === r.fingerprint)) return { ok: false, code: 'duplicate' };
    const id = `10000000-0000-0000-0000-${String(++n).padStart(12, '0')}`;
    replies.push({ id, note_id: noteId, session_date: s.date, name: r.name, body: r.text, user_id: r.userId, fingerprint: r.fingerprint, token: `rtok-${n}`,
      created_at: new Date(Date.parse('2026-12-16T12:00:00Z') + n * 1000).toISOString(), removed_at: null, hidden_at: null, hidden_by_name: null, hidden_reason: null });
    return { ok: true, id, removeToken: `rtok-${n}` };
  };
  deps.removeReply = async (s, id, token) => {
    const r = replies.find((x) => x.id === id && x.session_date === s.date);
    if (!r || r.removed_at) return { ok: false, code: 'not_found' };
    if (r.token !== token) return { ok: false, code: 'bad_token' };
    r.removed_at = deps.now().toISOString();
    return { ok: true };
  };
  deps.hideReply = async (s, h, id, reason) => {
    const r = replies.find((x) => x.id === id && x.session_date === s.date);
    if (!r) return { ok: false, code: 'not_found' };
    Object.assign(r, { hidden_at: deps.now().toISOString(), hidden_by_name: h.name, hidden_reason: reason });
    return { ok: true };
  };
  return deps;
}
const reply = (id, over = {}) => ({ action: 'reply', id, body: 'Thank you, I will bring this up in the open floor.', name: '', website: '', elapsedMs: 9000, ...over });

test('replies: anyone replies to a note, named or anonymous; they show under the note at once', async () => {
  const deps = withReplies(fakeDeps());
  const noteId = (await (await handleNotesPost(post(note()), 'next', deps)).json()).sent.id;
  const r1 = await handleNotesPost(post(reply(noteId)), '2026-12-21', deps);
  assert.equal(r1.status, 200);
  const j1 = await r1.json();
  assert.ok(j1.sentReply.id && j1.sentReply.removeToken, 'the browser gets a token to take the reply back');
  await handleNotesPost(post(reply(noteId, { name: 'Ana Reader', body: 'Same question here, please.' })), '2026-12-21', deps);
  const j = await (await handleNotesGet(get(), '2026-12-21', deps)).json();
  assert.deepEqual(j.notes[0].replies.map((r) => [r.name, r.body]), [[null, 'Thank you, I will bring this up in the open floor.'], ['Ana Reader', 'Same question here, please.']]);
});

test('replies: bad name, too short, spam, bots and repeats are handled like notes; unknown note is 404', async () => {
  const deps = withReplies(fakeDeps());
  const noteId = (await (await handleNotesPost(post(note()), 'next', deps)).json()).sent.id;
  assert.equal((await handleNotesPost(post(reply(noteId, { name: 'ana@example.org' })), 'next', deps)).status, 400);
  assert.equal((await handleNotesPost(post(reply(noteId, { body: 'x' })), 'next', deps)).status, 400);
  assert.equal((await handleNotesPost(post(reply(noteId, { body: 'buy <a href="x">now</a> today' })), 'next', deps)).status, 400);
  const bot = await (await handleNotesPost(post(reply(noteId, { website: 'http://bot' })), 'next', deps)).json();
  assert.equal(bot.sentReply.id, null);
  assert.equal(deps.replies.length, 0, 'nothing stored for bots');
  assert.equal((await handleNotesPost(post(reply(noteId)), 'next', deps)).status, 200);
  assert.equal((await handleNotesPost(post(reply(noteId, { body: 'Thank you, I will bring this up in the open floor!' })), 'next', deps)).status, 409, 'repeat');
  assert.equal((await handleNotesPost(post(reply('00000000-0000-0000-0000-000000000999')), 'next', deps)).status, 404);
});

test('replies stay open after the meeting ends, while new notes are closed', async () => {
  const before = withReplies(fakeDeps());
  const noteId = (await (await handleNotesPost(post(note()), 'next', before)).json()).sent.id;
  const after = withReplies(fakeDeps(() => null, AFTER));
  after.store.push(...before.store);
  assert.equal((await handleNotesPost(post(note({ body: 'Another note after the end of it.' })), '2026-12-21', after)).status, 409);
  const res = await handleNotesPost(post(reply(noteId)), '2026-12-21', after);
  assert.equal(res.status, 200);
  const j = await (await handleNotesGet(get(), '2026-12-21', after)).json();
  assert.equal(j.open, false);
  assert.equal(j.notes[0].replies.length, 1);
});

test('replies: the author takes theirs back with the token; the host hides spam with a public reason', async () => {
  let who = null;
  const deps = withReplies(fakeDeps(() => who));
  const noteId = (await (await handleNotesPost(post(note()), 'next', deps)).json()).sent.id;
  const sent = (await (await handleNotesPost(post(reply(noteId)), 'next', deps)).json()).sentReply;
  assert.equal((await handleNotesPost(post({ action: 'unreply', id: sent.id, token: 'wrong' }), 'next', deps)).status, 403);
  assert.equal((await handleNotesPost(post({ action: 'unreply', id: sent.id, token: sent.removeToken }), 'next', deps)).status, 200);
  let j = await (await handleNotesGet(get(), 'next', deps)).json();
  assert.equal(j.notes[0].replies.length, 0, 'taken back');
  const spam = (await (await handleNotesPost(post(reply(noteId, { body: 'Cheap watches for everyone today' })), 'next', deps)).json()).sentReply;
  who = READER;
  assert.equal((await handleNotesPost(post({ action: 'hide-reply', id: spam.id, reason: 'Advertising' }), 'next', deps)).status, 403);
  who = DAVEED;
  assert.equal((await handleNotesPost(post({ action: 'hide-reply', id: spam.id, reason: 'Advertising' }), 'next', deps)).status, 200);
  j = await (await handleNotesGet(get(), 'next', deps)).json();
  assert.deepEqual(j.notes[0].replies, [{ id: spam.id, name: null, body: '', createdAt: j.notes[0].replies[0].createdAt, hidden: { by: 'Daveed Benjamin', reason: 'Advertising', at: j.notes[0].replies[0].hidden.at } }]);
});

test('replies: a hidden note drops its replies from the public view; deps without replies still work', async () => {
  const v = toPublicNotes(
    [{ id: 'a', session_date: 'd', name: 'X', body: 'b', mode: 'read', user_id: null, created_at: '2026-12-15T00:00:00Z', removed_at: null, hidden_at: '2026-12-15T02:00:00Z', hidden_by_name: 'H', hidden_reason: 'spam', done_at: null, done_by_name: null }],
    [{ id: 'r', note_id: 'a', name: null, body: 'reply', created_at: '2026-12-15T01:00:00Z', removed_at: null, hidden_at: null, hidden_by_name: null, hidden_reason: null }],
  );
  assert.deepEqual(v[0].replies, []);
  const plain = fakeDeps();
  const noteId = (await (await handleNotesPost(post(note()), 'next', plain)).json()).sent.id;
  assert.equal((await handleNotesPost(post(reply(noteId)), 'next', plain)).status, 503);
  assert.deepEqual((await (await handleNotesGet(get(), 'next', plain)).json()).notes[0].replies, []);
});
