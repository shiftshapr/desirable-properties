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
  notesPageHref,
  parseNote,
  parseNoteName,
  parseNotifyEmail,
  sessionPageNotes,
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
  const replies = [];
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
    replies,
    replyRows: async (date) => replies.filter((r) => r.session_date === date),
    addReply: async (s, noteId, rep) => {
      const note = find(s, noteId);
      if (!note) return { ok: false, code: 'not_found' };
      if (note.removed_at || note.hidden_at) return { ok: false, code: 'note_gone' };
      if (replies.some((r) => r.note_id === noteId && !r.removed_at && r.fingerprint === rep.fingerprint)) return { ok: false, code: 'duplicate' };
      const id = `10000000-0000-0000-0000-${String(++n).padStart(12, '0')}`;
      replies.push({ id, note_id: noteId, session_date: s.date, name: rep.name, body: rep.text, user_id: rep.userId, fingerprint: rep.fingerprint,
        token: `rtok-${n}`, created_at: new Date(Date.parse('2026-12-15T12:00:00Z') + n * 1000).toISOString(),
        removed_at: null, hidden_at: null, hidden_by_name: null, hidden_reason: null });
      return { ok: true, id, removeToken: `rtok-${n}` };
    },
    removeReply: async (s, id, token) => {
      const r = replies.find((x) => x.id === id && x.session_date === s.date);
      if (!r || r.removed_at) return { ok: false, code: 'not_found' };
      if (r.token !== token) return { ok: false, code: 'bad_token' };
      r.removed_at = now().toISOString();
      return { ok: true };
    },
    hideReply: async (s, h, id, reason) => {
      const r = replies.find((x) => x.id === id && x.session_date === s.date);
      if (!r) return { ok: false, code: 'not_found' };
      r.hidden_at = now().toISOString();
      r.hidden_by_name = h.name;
      r.hidden_reason = reason;
      return { ok: true };
    },
    add: async (s, note) => {
      if (!open(s)) return { ok: false, code: 'closed' };
      if (rows.some((r) => r.session_date === s.date && !r.removed_at && r.fingerprint === note.fingerprint)) return { ok: false, code: 'duplicate' };
      const id = `00000000-0000-0000-0000-${String(++n).padStart(12, '0')}`;
      rows.push({
        id, session_date: s.date, name: note.name, body: note.text, mode: note.mode, user_id: note.userId, fingerprint: note.fingerprint,
        notify_email: note.notifyEmail, token: `tok-${n}`, created_at: new Date(Date.parse('2026-12-15T12:00:00Z') + n * 1000).toISOString(),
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
  assert.deepEqual(ok, { ok: true, name: null, text: 'A real note here', mode: 'chat', email: null });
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

const rep = (id, over = {}) => ({ action: 'reply', id, body: 'Agreed, an orientation map would help me too.', name: '', website: '', elapsedMs: 6000, ...over });

test('anyone can reply under a note, named or anonymous; replies show under their note', async () => {
  const deps = fakeDeps();
  const { sent } = await (await handleNotesPost(post(note({ name: 'Hilda Campbell' })), 'next', deps)).json();
  const a = await (await handleNotesPost(post(rep(sent.id)), 'next', deps)).json();
  assert.equal(a.notes[0].replies.length, 1);
  assert.equal(a.notes[0].replies[0].name, null, 'anonymous reply');
  assert.ok(a.sent.removeToken, 'the replier can take it back');
  const b = await (await handleNotesPost(post(rep(sent.id, { body: 'Thanks Hilda, we will read it out.', name: 'Ana Reader' })), 'next', deps)).json();
  assert.deepEqual(b.notes[0].replies.map((r) => r.name), [null, 'Ana Reader']);
});

test('replies stay open after the meeting ends (new notes do not)', async () => {
  const before = fakeDeps();
  const { sent } = await (await handleNotesPost(post(note()), 'next', before)).json();
  before.now = AFTER;
  assert.equal((await handleNotesPost(post(note({ body: 'A new note after the end' })), '2026-12-21', before)).status, 409);
  const r = await handleNotesPost(post(rep(sent.id)), '2026-12-21', before);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).notes[0].replies.length, 1);
});

test('reply spam: bots dropped silently, links refused, repeats refused, unknown note 404', async () => {
  const deps = fakeDeps();
  const { sent } = await (await handleNotesPost(post(note()), 'next', deps)).json();
  assert.equal((await (await handleNotesPost(post(rep(sent.id, { website: 'x' })), 'next', deps)).json()).sent.id, null);
  assert.equal((await handleNotesPost(post(rep(sent.id, { elapsedMs: 100 })), 'next', deps)).status, 200);
  assert.equal(deps.replies.length, 0);
  assert.equal((await handleNotesPost(post(rep(sent.id, { body: 'x http://a.b http://c.d http://e.f' })), 'next', deps)).status, 400);
  assert.equal((await handleNotesPost(post(rep(sent.id)), 'next', deps)).status, 200);
  assert.equal((await handleNotesPost(post(rep(sent.id)), 'next', deps)).status, 409);
  assert.equal((await handleNotesPost(post(rep('00000000-0000-0000-0000-000000000999')), 'next', deps)).status, 404);
  assert.equal((await handleNotesPost(post({ action: 'reply', id: sent.id, body: 'x' }), 'next', deps)).status, 400, 'too short');
});

test('the replier takes a reply back with its token; the host hides a reply; a hidden note drops its thread', async () => {
  let who = null;
  const deps = fakeDeps(() => who);
  const { sent } = await (await handleNotesPost(post(note()), 'next', deps)).json();
  const r1 = (await (await handleNotesPost(post(rep(sent.id)), 'next', deps)).json()).sent;
  assert.equal((await handleNotesPost(post({ action: 'remove-reply', id: r1.id, token: 'nope' }), 'next', deps)).status, 403);
  const gone = await (await handleNotesPost(post({ action: 'remove-reply', id: r1.id, token: r1.removeToken }), 'next', deps)).json();
  assert.equal(gone.notes[0].replies.length, 0);
  const r2 = (await (await handleNotesPost(post(rep(sent.id, { body: 'Cheap pills here, click now' })), 'next', deps)).json()).sent;
  who = READER;
  assert.equal((await handleNotesPost(post({ action: 'hide-reply', id: r2.id, reason: 'Advertising' }), 'next', deps)).status, 403);
  who = DAVEED;
  const hid = await (await handleNotesPost(post({ action: 'hide-reply', id: r2.id, reason: 'Advertising' }), 'next', deps)).json();
  assert.equal(hid.notes[0].replies[0].status, 'hidden');
  assert.equal(hid.notes[0].replies[0].body, '');
  const hidNote = await (await handleNotesPost(post({ action: 'hide', id: sent.id, reason: 'Spam note itself' }), 'next', deps)).json();
  assert.deepEqual(hidNote.notes[0].replies, []);
  assert.equal((await handleNotesPost(post(rep(sent.id, { body: 'Replying to a hidden note' })), 'next', deps)).status, 409);
});

test('a failed reply read still serves the notes (the deck reads this feed)', async () => {
  const deps = fakeDeps();
  await handleNotesPost(post(note()), 'next', deps);
  deps.replyRows = async () => { throw new Error('db down'); };
  const j = await (await handleNotesGet(get(), '2026-12-21', deps)).json();
  assert.equal(j.notes.length, 1);
  assert.deepEqual(j.notes[0].replies, []);
});

test('optional reply-email address: validated, stored privately, never in the public view', async () => {
  assert.deepEqual(parseNotifyEmail(''), { ok: true, email: null });
  assert.deepEqual(parseNotifyEmail(' Hilda@Example.org '), { ok: true, email: 'hilda@example.org' });
  for (const bad of ['hilda', 'a@b', 'a b@c.org', '<x@y.org>']) assert.equal(parseNotifyEmail(bad).ok, false, bad);
  const deps = fakeDeps();
  assert.equal((await handleNotesPost(post(note({ email: 'not-an-email' })), 'next', deps)).status, 400);
  const j = await (await handleNotesPost(post(note({ email: 'hilda@example.org' })), 'next', deps)).json();
  assert.equal(deps.store[0].notify_email, 'hilda@example.org');
  assert.ok(!JSON.stringify(j).includes('hilda@example.org'), 'the address never reaches the page');
});

test('each new reply is passed to notifyReply; a failing email never fails the reply', async () => {
  const deps = fakeDeps();
  const calls = [];
  deps.notifyReply = async (s, noteId, r) => { calls.push({ date: s.date, noteId, ...r }); };
  const { sent } = await (await handleNotesPost(post(note({ email: 'hilda@example.org' })), 'next', deps)).json();
  await handleNotesPost(post(rep(sent.id, { name: 'Daveed Benjamin' })), 'next', deps);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].noteId, sent.id);
  assert.equal(calls[0].name, 'Daveed Benjamin');
  deps.notifyReply = async () => { throw new Error('resend down'); };
  const r = await handleNotesPost(post(rep(sent.id, { body: 'A second reply here' })), 'next', deps);
  assert.equal(r.status, 200);
  assert.ok(deps.logs.some((l) => l.includes('reply email failed')));
  await handleNotesPost(post(rep(sent.id, { body: 'Bot reply', website: 'x' })), 'next', deps);
  assert.equal(calls.length, 1, 'dropped bot replies send nothing');
});

test('the view says whether the viewer is signed in (their replies then go to their account email)', async () => {
  const out = await (await handleNotesGet(get(), '2026-12-21', fakeDeps(() => null))).json();
  assert.equal(out.viewer.signedIn, false);
  const inn = await (await handleNotesGet(get(), '2026-12-21', fakeDeps(() => READER))).json();
  assert.equal(inn.viewer.signedIn, true);
});

// Daveed, 27 Dec 2026: "The session page should only show notes sent during the week, not last week as it is doing now".
const P7 = { date: '2026-12-07', title: 'Part two', startsAt: '2026-12-07T18:00:00Z', endsAt: '2026-12-07T19:30:00Z', href: '/events/listening-2026-12-07' };
const P21 = { ...S21, href: '/events/listening-2026-12-21' };
const N28 = { date: '2026-12-28', title: 'Year in retrospect', startsAt: '2026-12-28T18:00:00Z', endsAt: '2026-12-28T19:30:00Z', href: '/send-a-note' };
const N04 = { date: '2027-01-04', title: 'The bridge', startsAt: '2027-01-04T18:00:00Z', endsAt: '2027-01-04T19:30:00Z', href: '/send-a-note' };
const ALL = [N04, P21, P7, N28, S14];
const shown = (date, at) => {
  const { show, own, ownOn } = sessionPageNotes(ALL, date, new Date(at));
  return [show?.date ?? null, own?.date ?? null, ownOn?.date ?? null];
};

test('a session page lists the notes sent during its week: those for the next meeting, not those its own meeting got', () => {
  // The reported case: Sunday 27 December, on the December 21-27 page.
  assert.deepEqual(shown('2026-12-21', '2026-12-27T19:56:00Z'), ['2026-12-28', '2026-12-21', '2026-12-14']);
  // The notes of 15 and 18 December, for the 21 December meeting, are on the December 14-20 page.
  assert.deepEqual(shown('2026-12-14', '2026-12-27T19:56:00Z'), ['2026-12-21', '2026-12-14', '2026-12-07']);
});

test('the change of week: a page keeps its own week once the next meeting ends, and the new page starts the next', () => {
  assert.equal(shown('2026-12-21', '2026-12-21T19:29:59Z')[0], '2026-12-21', 'until its meeting ends, a page takes the notes for it');
  assert.equal(shown('2026-12-21', '2026-12-21T19:30:00Z')[0], '2026-12-28', 'the next week starts when the meeting ends');
  for (const at of ['2026-12-28T18:45:00Z', '2026-12-28T19:30:01Z', '2027-01-10T00:00:00Z']) assert.equal(shown('2026-12-21', at)[0], '2026-12-28', at);
  assert.equal(shown('2026-12-28', '2026-12-28T19:30:01Z')[0], '2027-01-04');
  assert.equal(shown('2027-01-04', '2027-01-05T00:00:00Z')[0], null, 'no later meeting planned');
});

test('every meeting\'s notes are always listed on some session page once it has one, so none disappears', () => {
  const pages = ALL.filter((s) => s.href.startsWith('/events/'));
  for (const at of ['2026-12-27T19:56:00Z', '2026-12-28T18:45:00Z', '2027-02-01T00:00:00Z']) {
    for (const s of pages) {
      const listedOn = pages.filter((p) => {
        const r = sessionPageNotes(ALL, p.date, new Date(at));
        return r.show?.date === s.date || (r.own?.date === s.date && !r.ownOn);
      });
      assert.ok(listedOn.length >= 1, `${s.date} at ${at}`);
    }
  }
  // A week whose session has no page: the meeting's own page lists them itself.
  const gap = [{ ...S14, href: '/send-a-note' }, P21, N28];
  assert.equal(sessionPageNotes(gap, '2026-12-21', new Date('2026-12-27T00:00:00Z')).ownOn, null);
});

test('reply emails link to the page that lists the note', () => {
  assert.equal(notesPageHref(ALL, P21), '/events/listening-2026-12-14#notes');
  assert.equal(notesPageHref(ALL, N28), '/events/listening-2026-12-21#notes');
  assert.equal(notesPageHref(ALL, N04), '/send-a-note#notes', 'the 28 December session has no page yet');
});
