'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const core = require('../segment-reminders-core');
const { tick, store, keyOf } = require('../segment-reminders');

// Monday 21 Dec 2026, 10:00 PT = 18:00Z. Thursday 17 Dec 9 AM PT = 17:00Z; Sunday 20 Dec 9 AM PT = 17:00Z.
function day(over = {}) {
  const seg = (key, label, starts, minutes, extra = {}) => ({ key, label, starts_at: starts, minutes, span: 'part', kind: 'segment', run_by: null, status: 'open', base_status: 'open', detail_label: null, detail: null, claims: [], co_leads: [], ...extra });
  const d = {
    date: '2026-12-21', starts_at: '2026-12-21T18:00:00Z', ends_at: '2026-12-21T19:30:00Z', step_back_until: '2026-12-17T18:00:00Z',
    reminders: { thursday: '2026-12-17T17:00:00Z', sunday: '2026-12-20T17:00:00Z' },
    segments: [
      seg('host', 'Host', '2026-12-21T18:00:00Z', 90, { span: 'meeting', status: 'gated', base_status: 'gated', claims: [{ id: 1, name: 'Ana Reader', email: 'ana@example.org', state: 'confirmed' }] }),
      seg('welcome', 'Welcome', '2026-12-21T18:00:00Z', 5, { run_by: 'Deepi' }),
      seg('opening', 'Meta-layer opening', '2026-12-21T18:05:00Z', 25, { status: 'gated', base_status: 'gated', claims: [{ id: 5, name: 'Ben Ode', email: 'ben@example.org', state: 'requested', note: 'I can do bridges' }] }),
      seg('ballot', 'Ballot results and listening', '2026-12-21T18:30:00Z', 25, { claims: [
        { id: 2, name: 'Cara Lee', email: 'cara@example.org', state: 'confirmed' },
        { id: 3, name: 'Dan Ruiz', email: 'Dan@Example.org', state: 'confirmed' },
        { id: 4, name: 'Daveed Benjamin', email: 'daveed@bridgit.io', state: 'confirmed' }] }),
      seg('book_club', 'Book club', '2026-12-21T18:55:00Z', 20, { detail_label: 'Chapter', claims: [{ id: 6, name: 'Eve Bounce', email: 'eve@dead.example', state: 'confirmed' }] }),
      seg('closing', 'Closing', '2026-12-21T19:15:00Z', 5, { run_by: 'Deepi' }),
    ],
    ...over,
  };
  for (const s of d.segments) s.co_leads = s.claims.filter((c) => c.state === 'confirmed').map((c) => ({ name: c.name }));
  return d;
}
const lists = () => ({ unsub: new Set(), dpOpt: new Set(), emailOptout: new Set(), bounced: new Set(['eve@dead.example']) });

test('stageDue: Thursday window, Sunday window, none after the start', () => {
  const d = day();
  assert.strictEqual(core.stageDue(d, new Date('2026-12-17T16:59:00Z')), null);
  assert.strictEqual(core.stageDue(d, new Date('2026-12-17T17:00:00Z')), 'thursday');
  assert.strictEqual(core.stageDue(d, new Date('2026-12-19T12:00:00Z')), 'thursday');
  assert.strictEqual(core.stageDue(d, new Date('2026-12-20T17:00:00Z')), 'sunday');
  assert.strictEqual(core.stageDue(d, new Date('2026-12-21T17:31:00Z')), null);
});

test('recipients: confirmed only, bounced skipped, owner separated, sent records respected', () => {
  const d = day();
  const sent = { [keyOf('cara@example.org', 'ballot')]: { name: 'Cara Lee' } };
  const rc = core.recipients(d, lists(), sent, { keyOf, owner: 'daveed@bridgit.io' });
  assert.deepStrictEqual(rc.todo.map((p) => p.name), ['Ana Reader', 'Dan Ruiz']);
  assert.strictEqual(rc.todo[1].email, 'dan@example.org');
  assert.deepStrictEqual(rc.ownerItems.map((p) => p.name), ['Daveed Benjamin']);
  assert.deepStrictEqual(rc.skipped.map((k) => k.name), ['Eve Bounce']);
  assert.strictEqual(rc.already.length, 1); // Ben's request is not a seat
});

test('compose: co-lead Thursday names co-leads, prep kit link, PT and UTC time', () => {
  const d = day();
  const seg = d.segments.find((s) => s.key === 'ballot');
  const m = core.compose({ stage: 'thursday', day: d, seg, person: { email: 'dan@example.org', name: 'Dan Ruiz' }, title: 'Meta-Layer Monday', tz: 'America/Los_Angeles' });
  assert.match(m.subject, /^You're co-leading Ballot results and listening on Monday, December 21$/);
  assert.match(m.body, /^Hi Dan,/);
  assert.match(m.body, /10:30 AM PT \(18:30 UTC\)/);
  assert.match(m.body, /Your co-leads: Cara Lee and Daveed Benjamin\./);
  assert.match(m.body, /https:\/\/desirableproperties\.org\/lead\?date=2026-12-21#lead-a-segment/);
  assert.doesNotMatch(m.body, /—/);
});

test('compose: host gets the run of the session and the uncovered parts; book club asks for the chapter', () => {
  const d = day();
  const host = core.compose({ stage: 'thursday', day: d, seg: d.segments[0], person: { email: 'ana@example.org', name: 'Ana Reader' }, title: 'Meta-Layer Monday', tz: 'America/Los_Angeles' });
  assert.match(host.subject, /^You're hosting Meta-Layer Monday/);
  assert.match(host.body, /- 10:00 AM Welcome, 5 min: run by Deepi/);
  assert.match(host.body, /Meta-layer opening has no co-lead yet/);
  const bc = core.compose({ stage: 'sunday', day: d, seg: d.segments[4], person: { email: 'x@example.org', name: 'Eve' }, title: 'Meta-Layer Monday', tz: 'America/Los_Angeles' });
  assert.match(bc.subject, /^Tomorrow: you co-lead Book club$/);
  assert.match(bc.body, /Chapter: not named yet/);
});

test('changes: late step-back is reported, early is not; new gated request is reported once', () => {
  const before = day();
  const snap = core.snapshot([before]);
  snap['2026-12-21'].opening.requested = []; // Ben's request is new
  const after = day();
  const ballot = after.segments.find((s) => s.key === 'ballot');
  ballot.claims = ballot.claims.filter((c) => c.name !== 'Cara Lee');
  const early = core.changes(snap, [after], new Date('2026-12-16T12:00:00Z'));
  assert.deepStrictEqual(early.map((e) => e.type), ['request']);
  const late = core.changes(snap, [after], new Date('2026-12-18T12:00:00Z'));
  assert.deepStrictEqual(late.map((e) => `${e.type}:${e.name}`), ['request:Ben Ode', 'late:Cara Lee']);
  assert.strictEqual(late[1].uncovered, false);
  const n = core.noticeText(late[1], { tz: 'America/Los_Angeles', title: 'Meta-Layer Monday' });
  assert.match(n.subject, /Cara Lee stepped back from Ballot results and listening/);
  assert.match(n.text, /Still leading it: Dan Ruiz, Daveed Benjamin\./);
  assert.deepStrictEqual(core.changes(core.snapshot([after]), [after], new Date('2026-12-18T12:00:00Z')), []);
});

test('tick: sends Thursday once per person, owner via notify, uncovered note once, queues failed notices', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'segrem-'));
  const st = store(dir);
  const sends = [], notes = [];
  let notifyOk = true;
  const deps = {
    now: () => new Date('2026-12-17T17:05:00Z'),
    read: () => ({ live: true, title: 'Meta-Layer Monday', tz: 'America/Los_Angeles', days: [day()] }),
    lists: async () => lists(),
    dropDeadDomains: async (people) => ({ ok: people, dead: [] }),
    send: async (to, subject) => { sends.push([to, subject]); return { ok: true, messageId: 'm1' }; },
    notify: (subject) => { notes.push(subject); return { ok: notifyOk, out: notifyOk ? 'sent' : 'down' }; },
    html: (b) => b,
    sleep: async () => {},
  };
  await tick(deps, st, {});
  assert.deepStrictEqual(sends.map((s) => s[0]), ['ana@example.org', 'cara@example.org', 'dan@example.org']);
  assert.ok(notes.some((n) => /^Monday, December 21: you lead Ballot results and listening$/.test(n)));
  assert.ok(!notes.some((n) => /\[Your reminder\]/.test(n)));
  assert.ok(notes.some((n) => /still needs? a lead/.test(n)));
  const n1 = notes.length;
  await tick(deps, st, {});
  assert.strictEqual(sends.length, 3);
  assert.strictEqual(notes.length, n1); // nothing new: no repeats

  // Cara steps back late while notices are down: the notice is queued, then sent on the next tick
  const d2 = day();
  d2.segments.find((s) => s.key === 'ballot').claims.splice(0, 1);
  deps.read = () => ({ live: true, title: 'Meta-Layer Monday', tz: 'America/Los_Angeles', days: [d2] });
  deps.now = () => new Date('2026-12-18T10:00:00Z');
  notifyOk = false;
  await tick(deps, st, {});
  assert.strictEqual(st.queue().length, 1);
  notifyOk = true;
  await tick(deps, st, {});
  assert.strictEqual(st.queue().length, 0);
  assert.ok(notes.filter((n) => /Cara Lee stepped back/.test(n)).length >= 2);
});

test('tick: holds when the do-not-email lists cannot be read, and waits quietly when Gov Hub has no sign-ups', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'segrem-'));
  const st = store(dir);
  const sends = [], notes = [];
  const deps = {
    now: () => new Date('2026-12-20T17:05:00Z'),
    read: () => ({ live: true, title: 'Meta-Layer Monday', tz: 'America/Los_Angeles', days: [day()] }),
    lists: async () => { throw new Error('box1 down'); },
    send: async (to) => { sends.push(to); return { ok: true }; },
    notify: (s) => { notes.push(s); return { ok: true, out: 'sent' }; },
    html: (b) => b,
    sleep: async () => {},
  };
  for (let i = 0; i < 4; i++) await tick(deps, st, {});
  assert.strictEqual(sends.length, 0);
  assert.deepStrictEqual(notes, ['DP segment reminders held: sunday reminder for 2026-12-21']);
  const r = await tick({ ...deps, read: () => ({ live: false, why: 'no segment service' }) }, store(fs.mkdtempSync(path.join(os.tmpdir(), 'segrem-'))), {});
  assert.strictEqual(r.live, false);
});

test('book club chapter from the schedule; the owner gets one summary, not a volunteer reminder', () => {
  const d = day();
  core.fillScheduled(d, (date, key) => (key === 'book_club' ? 'What Becomes Possible: the applications chapter' : null));
  const bc = d.segments.find((s) => s.key === 'book_club');
  assert.strictEqual(bc.detail, 'What Becomes Possible: the applications chapter');
  const m = core.compose({ stage: 'sunday', day: d, seg: bc, person: { email: 'x@example.org', name: 'Eve' }, title: 'Meta-Layer Monday', tz: 'America/Los_Angeles' });
  assert.match(m.body, /Chapter: What Becomes Possible: the applications chapter \(this week's book club reading/);
  assert.doesNotMatch(m.body, /not named yet/);
  const o = core.composeOwner({ stage: 'sunday', day: d, segs: [d.segments[2], d.segments[3], bc], title: 'Meta-Layer Monday', tz: 'America/Los_Angeles' });
  assert.strictEqual(o.subject, 'Tomorrow: you lead Meta-layer opening, Ballot results and listening, Book club');
  assert.match(o.body, /Chapter: What Becomes Possible/);
  assert.doesNotMatch(o.body, /Hi |Thank you|slide content|Daveed$/);
});
