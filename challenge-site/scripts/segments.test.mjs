// Lead a segment (src/lib/segments/segments-core.ts): who may act, that a person acts only as themselves, host-only
// actions, host notice when someone steps back late, chips, dates and the prep kit.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chipLabel, handleSegmentsGet, handleSegmentsPost, prepKit, upcomingMondays, withScheduledDetails } from '../src/lib/segments/segments-core.ts';

const ANA = { email: 'ana@example.org', name: 'Ana Reader', host: false };
const HOST = { email: 'host@example.org', name: 'Host', host: true };

function deps(viewer, actResult = { ok: true }) {
  const calls = [];
  const notices = [];
  return {
    calls,
    notices,
    viewer: async () => viewer,
    day: async (date, email, admin) => {
      calls.push(['day', date, email, admin]);
      return { status: 200, body: { ok: true, day: { date } } };
    },
    range: async () => ({ status: 200, body: { ok: true, days: [] } }),
    act: async (date, key, body) => {
      calls.push(['act', date, key, body]);
      return { status: actResult.ok ? 200 : 409, body: actResult };
    },
    notifyHost: async (n) => notices.push(n),
  };
}

const post = (body) => new Request('http://x/api', { method: 'POST', body: JSON.stringify(body) });

test('signed-out people cannot sign up; signed-in people act as themselves', async () => {
  assert.equal((await handleSegmentsPost(post({ action: 'sign_up', segment: 'ballot' }), '2027-01-11', deps(null))).status, 401);
  const d = deps(ANA);
  const r = await handleSegmentsPost(post({ action: 'sign_up', segment: 'ballot', email: 'someone-else@example.org', name: 'Not me' }), '2027-01-11', d);
  assert.equal(r.status, 200);
  const act = d.calls.find((c) => c[0] === 'act');
  assert.deepEqual(act[3], { action: 'sign_up', email: 'ana@example.org', name: 'Ana Reader' });
});

test('host actions need a host, and carry host + by', async () => {
  assert.equal((await handleSegmentsPost(post({ action: 'approve', segment: 'opening', claim_id: 3 }), '2027-01-11', deps(ANA))).status, 403);
  const d = deps(HOST);
  await handleSegmentsPost(post({ action: 'set', segment: 'opening', status: 'filled', seats: 2 }), '2027-01-11', d);
  assert.deepEqual(d.calls.find((c) => c[0] === 'act')[3], { action: 'set', host: true, by: 'host@example.org', status: 'filled', seats: 2 });
  assert.deepEqual(d.calls.at(-1), ['day', '2027-01-11', 'host@example.org', true]);
});

test('stepping back late or leaving a segment uncovered tells the host', async () => {
  const d = deps(ANA, { ok: true, late: true, uncovered: false });
  await handleSegmentsPost(post({ action: 'withdraw', segment: 'ballot' }), '2027-01-11', d);
  assert.deepEqual(d.notices, [{ date: '2027-01-11', key: 'ballot', name: 'Ana Reader', late: true, uncovered: false }]);
  const quiet = deps(ANA, { ok: true, late: false, uncovered: false });
  await handleSegmentsPost(post({ action: 'withdraw', segment: 'ballot' }), '2027-01-11', quiet);
  assert.equal(quiet.notices.length, 0);
});

test('errors read as sentences; bad input is refused', async () => {
  const d = deps(ANA, { ok: false, error: 'already_signed_up' });
  const r = await handleSegmentsPost(post({ action: 'sign_up', segment: 'ballot' }), '2027-01-11', d);
  assert.equal((await r.json()).error, 'You have already signed up for this segment.');
  assert.equal((await handleSegmentsPost(post({ action: 'nuke', segment: 'ballot' }), '2027-01-11', deps(ANA))).status, 400);
  assert.equal((await handleSegmentsGet('11-01-2027', deps(ANA))).status, 400);
});

test('a reader sees no admin view; a host does', async () => {
  const d = deps(ANA);
  await handleSegmentsGet('2027-01-11', d);
  assert.deepEqual(d.calls[0], ['day', '2027-01-11', 'ana@example.org', false]);
  const signedOut = deps(null);
  const body = await (await handleSegmentsGet('2027-01-11', signedOut)).json();
  assert.equal(body.viewer.signedIn, false);
});

test('chips, Mondays and the prep kit', () => {
  assert.equal(chipLabel({ led: 3, total: 3, open: 0, gated: 0, chip: 'all_led' }), '3/3 led');
  assert.equal(chipLabel({ led: 1, total: 3, open: 2, gated: 0, chip: 'open' }), '2 open');
  assert.deepEqual(upcomingMondays('2026-12-15', 3), ['2026-12-21', '2026-12-28', '2027-01-04']);
  assert.deepEqual(upcomingMondays('2026-12-21', 1), ['2026-12-21']);
  assert.ok(prepKit('host', { date: '2027-01-04', subject: null, subjectNotes: null, learningPads: [], previousSession: null, bookClub: null, bookContentsHref: '' }).items.length >= 3);
  const base = { date: '2027-01-04', subject: 'The bridge', subjectNotes: null, learningPads: [{ title: 'Bridges', href: '/pads/learn/bridges' }], previousSession: { date: '2026-12-28', href: '/events/x' }, bookClub: null, bookContentsHref: 'https://book/viewer/contents' };
  const kit = prepKit('opening', base);
  assert.ok(kit.items.some((i) => i.href === '/pads/learn/bridges'));
  assert.deepEqual(kit.steps.map((s) => s.due), ['2026-12-31', '2027-01-03', '2027-01-04']);
  assert.ok(prepKit('opening', { ...base, learningPads: [] }).items.some((i) => i.href === '/pads/learn'));
  assert.ok(prepKit('ballot', base).items.some((i) => i.href === '/events/x'));
  assert.ok(prepKit('book_club', base).items.some((i) => i.href === 'https://book/viewer/contents'));
});

test('run of show: host apart, parts in order with who runs them', async () => {
  const { runOfShow, handleRunOfShow } = await import('../src/lib/segments/segments-core.ts');
  const seg = (key, kind, extra = {}) => ({ key, label: key, kind, span: 'segment', minutes: 5, starts_at: 'x', run_by: null, co_leads: [], detail: null, ...extra });
  const day = { date: '2027-01-11', starts_at: 'a', ends_at: 'b', segments: [
    seg('host', 'segment', { span: 'meeting', co_leads: [{ name: 'Hana' }] }),
    seg('welcome', 'opening', { run_by: 'Deepi' }),
    seg('ballot', 'segment', { co_leads: [{ name: 'Ana' }, { name: 'Ben' }] }),
    seg('linger', 'linger', { run_by: 'Deepi' }),
  ] };
  const r = runOfShow(day);
  assert.deepEqual(r.host, { name: 'Hana' });
  assert.deepEqual(r.segments.map((s) => [s.id, s.kind, s.run_by, s.leads]), [['welcome', 'opening', 'Deepi', []], ['ballot', 'segment', null, ['Ana', 'Ben']], ['linger', 'linger', 'Deepi', []]]);
  const res = await handleRunOfShow('2027-01-11', { day: async () => ({ status: 200, body: { ok: true, day } }) });
  assert.equal((await res.json()).host.name, 'Hana');
});

test('an empty book club chapter shows the scheduled reading; a chapter the co-leads named wins', () => {
  const sched = (date, key) => (key === 'book_club' && date === '2026-12-21' ? 'What Becomes Possible' : null);
  const body = { days: [{ date: '2026-12-21', segments: [
    { key: 'book_club', detail_label: 'Chapter', detail: null },
    { key: 'ballot', detail_label: null, detail: null },
  ] }], day: { date: '2026-12-28', segments: [{ key: 'book_club', detail_label: 'Chapter', detail: 'DP7' }] } };
  withScheduledDetails(body, sched);
  assert.equal(body.days[0].segments[0].detail, 'What Becomes Possible');
  assert.equal(body.days[0].segments[0].detail_source, 'schedule');
  assert.equal(body.days[0].segments[1].detail, null);
  assert.equal(body.day.segments[0].detail, 'DP7');
  assert.equal(body.day.segments[0].detail_source, undefined);
});
