// Current session: a session whose ballot is still open stays current; then the next upcoming session takes over.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentSession, sessionWithOpenBallot } from '../src/lib/current-session.ts';
import { DP_ROUNDUP_EVENTS } from '../src/lib/dp-roundups.ts';
import { BALLOT_2026_11_16 } from '../src/data/sessions/2026-11-16-ballot.ts';

const NOV16 = '/events/meta-governance-2026-11-16';
const NOV23 = '/events/listening-2026-11-23';

test('the four DP Listening Experiment sessions are scheduled, 10:00–11:30 PT, with their Luma pages', () => {
  const le = DP_ROUNDUP_EVENTS.filter((e) => e.title.startsWith('DP Listening Experiment'));
  assert.deepEqual(le.map((e) => [e.date, e.title, e.lumaUrl, e.href]), [
    ['2026-11-23', 'DP Listening Experiment 1/4: Creating a Living Book Together', 'https://luma.com/nqyu7j5r', '/roundups/2026-11-23'],
    ['2026-11-30', 'DP Listening Experiment 2/4: Creating a Living Book Together', 'https://luma.com/gra1xda9', '/roundups/2026-11-30'],
    ['2026-12-07', 'DP Listening Experiment 3/4: Creating a Living Book Together', 'https://luma.com/ihn1dfw9', '/roundups/2026-12-07'],
    ['2026-12-14', 'DP Listening Experiment 4/4: Creating a Living Book Together', 'https://luma.com/pt5uhcqz', '/roundups/2026-12-14'],
  ]);
  for (const e of le) {
    assert.equal(e.kind, 'gathering');
    assert.equal(new Date(e.startsAt).toISOString(), `${e.date}T18:00:00.000Z`);
    assert.equal(new Date(e.endsAt).toISOString(), `${e.date}T19:30:00.000Z`);
    assert.doesNotMatch(e.details ?? '', /zoom\.us/i);
  }
});

test('16 Nov stays current while its ballot is open, then 23 Nov takes over', () => {
  assert.equal(BALLOT_2026_11_16.closesAt, '2026-11-23T04:00:00.000Z');
  assert.equal(currentSession(new Date('2026-11-16T17:00:00Z')).href, NOV16); // before it starts: next upcoming
  assert.equal(currentSession(new Date('2026-11-19T21:00:00Z')).href, NOV16); // voting open
  const last = currentSession(new Date('2026-11-23T03:59:59Z'));
  assert.equal(last.href, NOV16);
  assert.equal(last.upcoming, false);
  const after = currentSession(new Date('2026-11-23T04:00:00Z'));
  assert.equal(after.href, NOV23);
  assert.equal(after.chatHref, `${NOV23}#session-chat`);
  assert.equal(after.title, 'DP Listening Experiment 1/4: Creating a Living Book Together');
  assert.equal(after.upcoming, true);
  const sameDay = currentSession(new Date('2026-11-23T22:00:00Z'));
  assert.equal(sameDay.href, NOV23);
  assert.equal(sameDay.upcoming, false);
  const end = currentSession(new Date('2027-01-01T00:00:00Z'));
  assert.equal(end.href, '/events/listening-2026-12-14');
  assert.equal(end.upcoming, false);
});

test('with no ballots, the next unended session is current', () => {
  assert.equal(currentSession(new Date('2026-11-19T21:00:00Z'), { ballots: [], pendingBallotPaths: [] }).href, NOV23);
});

// Every phase boundary of a session week: meeting, review (48 h), council screening, voting (72 h), results. The session
// stays current through all of them and hands over only once its voting has closed and its results are on the next
// meeting's session (`ballotResults`). Regression: on 25-27 Nov and 2-3 Dec the
// menu pointed at the next week's session while council screening was still running.
const NOV30 = '/events/listening-2026-11-30';
for (const [label, iso, href] of [
  ['23 Nov: meeting starts', '2026-11-23T18:00:00Z', NOV23],
  ['23 Nov: meeting ends', '2026-11-23T19:30:00Z', NOV23],
  ['23 Nov: review open', '2026-11-25T00:00:00Z', NOV23],
  ['23 Nov: 48 h after the meeting, still in review', '2026-11-25T19:30:00Z', NOV23],
  ['23 Nov: review closes, screening starts', '2026-11-26T04:00:00Z', NOV23],
  ['23 Nov: during council screening', '2026-11-26T20:00:00Z', NOV23],
  ['23 Nov: voting opens', '2026-11-27T04:00:00Z', NOV23],
  ['23 Nov: last second of voting', '2026-11-30T03:59:59Z', NOV23],
  ['23 Nov: voting closed, 30 Nov is next', '2026-11-30T04:00:00Z', NOV30],
  ['30 Nov: meeting', '2026-11-30T18:30:00Z', NOV30],
  ['30 Nov: review open', '2026-12-01T20:00:00Z', NOV30],
  ['30 Nov: 48 h after the meeting (the bug)', '2026-12-02T19:30:00Z', NOV30],
  ['30 Nov: council screening, 3 Dec 3:36 PM PT (the report)', '2026-12-03T23:36:51Z', NOV30],
  ['30 Nov: last second of screening', '2026-12-04T04:39:59Z', NOV30],
  ['30 Nov: voting opens', '2026-12-04T04:40:00Z', NOV30],
  ['30 Nov: last second of voting', '2026-12-07T04:39:59Z', NOV30],
  // 7 Dec carries the 30 Nov results (added 7 Dec), so 7 Dec (its own page since the meeting) takes over once the 30 Nov vote has closed.
  ['30 Nov: voting closed, results on 7 Dec', '2026-12-07T04:40:00Z', '/events/listening-2026-12-07'],
  ['30 Nov: one second before the 7 Dec meeting', '2026-12-07T17:59:59Z', '/events/listening-2026-12-07'],
  ['7 Dec meeting starts', '2026-12-07T18:00:00Z', '/events/listening-2026-12-07'],
]) {
  test(`current session at phase boundary: ${label}`, () => {
    assert.equal(currentSession(new Date(iso)).href, href);
  });
}

test('after its vote closes, a session hands over only once the next session carries its results', () => {
  const gatherings = DP_ROUNDUP_EVENTS.filter((e) => e.kind === 'gathering');
  const base = gatherings.map((e) => (e.date === '2026-12-07' ? { ...e, ballotResults: undefined } : e));
  const withResults = gatherings.map((e) => (e.date === '2026-12-07'
    ? { ...e, ballotResults: { slug: 'listening-2026-11-30', pageHref: NOV30, heading: 'Results of the 30 November ballot' } }
    : e));
  assert.equal(currentSession(new Date('2026-12-07T04:39:59Z'), { sessions: withResults }).href, NOV30); // still voting
  assert.equal(currentSession(new Date('2026-12-07T04:40:00Z'), { sessions: withResults }).href, '/events/listening-2026-12-07');
  assert.equal(currentSession(new Date('2026-12-07T04:40:00Z'), { sessions: base }).href, NOV30);
});

test('a registered ballot with no times yet holds its session until the next session starts', () => {
  const sessions = DP_ROUNDUP_EVENTS.filter((e) => e.kind === 'gathering');
  const at = (iso) => currentSession(new Date(iso), { ballots: [], pendingBallotPaths: [NOV23] }).href;
  assert.equal(at('2026-11-27T00:00:00Z'), NOV23);
  assert.equal(at('2026-11-30T17:59:59Z'), NOV23);
  assert.equal(at('2026-11-30T18:00:00Z'), NOV30);
  assert.ok(sessions.length >= 4);
});

test('a session with no ballot stays current for 48 hours after its meeting', () => {
  const at = (iso) => currentSession(new Date(iso), { ballots: [], pendingBallotPaths: [] }).href;
  assert.equal(at('2026-11-25T19:29:59Z'), NOV23);
  assert.equal(at('2026-11-25T19:30:00Z'), NOV30);
});

test('a ballot only holds a session that has started; the latest such session wins', () => {
  const sessions = DP_ROUNDUP_EVENTS.filter((e) => e.kind === 'gathering');
  const ballots = [{ pagePath: NOV16, closesAt: '2026-12-31T00:00:00Z' }];
  // No pending (untimed) ballots here: the 14 Dec draft ballot would otherwise hold its own session.
  assert.equal(sessionWithOpenBallot(sessions, new Date('2026-11-15T00:00:00Z'), ballots, []), undefined);
  assert.equal(sessionWithOpenBallot(sessions, new Date('2026-12-20T00:00:00Z'), ballots, [])?.pageHref, NOV16);
});

test('community sessions carry a specific meeting title next to the series title', async () => {
  const { SESSION_2026_11_16 } = await import('../src/data/sessions/2026-11-16.ts');
  const nov16 = DP_ROUNDUP_EVENTS.find((e) => e.date === '2026-11-16');
  assert.equal(nov16.meetingTitle, SESSION_2026_11_16.meetingTitle);
  assert.equal(nov16.meetingTitle, 'Meeting agreements: how we decide');
  assert.equal(nov16.seriesTitle, SESSION_2026_11_16.title);
  assert.equal(SESSION_2026_11_16.date, '2026-11-16');
  for (const e of DP_ROUNDUP_EVENTS.filter((x) => x.kind === 'gathering')) assert.ok(e.meetingTitle, e.date);
  const after = currentSession(new Date('2026-11-23T04:00:00Z'));
  assert.equal(after.meetingTitle, 'Ballot results and the first weekly cycle');
  const { SESSION_2026_11_23 } = await import('../src/data/sessions/2026-11-23.ts');
  const nov23 = DP_ROUNDUP_EVENTS.find((e) => e.date === '2026-11-23');
  assert.equal(nov23.meetingTitle, SESSION_2026_11_23.meetingTitle);
  assert.equal(nov23.seriesTitle, SESSION_2026_11_23.title);
  assert.equal(nov23.pageHref, `/events/${SESSION_2026_11_23.slug}`);
  assert.equal(SESSION_2026_11_23.date, '2026-11-23');
});

test('23 Nov review opens 24 Nov 04:00 UTC for 48 hours, as voted on 16 Nov', async () => {
  const { SESSION_2026_11_23 } = await import('../src/data/sessions/2026-11-23.ts');
  const { isDraftVisible, phaseRows } = await import('../src/lib/sessions/session-phases.ts');
  assert.equal(SESSION_2026_11_23.draftVisibleAt, '2026-11-24T04:00:00Z');
  assert.equal(isDraftVisible(SESSION_2026_11_23, new Date('2026-11-24T03:59:59Z')), false);
  assert.equal(isDraftVisible(SESSION_2026_11_23, new Date('2026-11-24T04:00:00Z')), true);
  assert.equal(phaseRows(SESSION_2026_11_23, new Date('2026-11-24T02:00:00Z')).current, 'Preparing the draft');
  assert.equal(phaseRows(SESSION_2026_11_23, new Date('2026-11-25T00:00:00Z')).current, 'Community verification open');
  assert.equal(phaseRows(SESSION_2026_11_23, new Date('2026-11-26T03:59:59Z')).current, 'Community verification open');
  // Review closes and council screening starts on the same clock tick (voted rule: 24 hours from the review closing).
  const at0400 = phaseRows(SESSION_2026_11_23, new Date('2026-11-26T04:00:00Z'));
  assert.equal(at0400.current, 'Council screening');
  assert.equal(at0400.rows.find((r) => r.phase === 'Community verification closed').state, 'done');
  const open = SESSION_2026_11_23.phaseHistory.find((e) => e.phase === 'Community verification open');
  const closed = SESSION_2026_11_23.phaseHistory.find((e) => e.phase === 'Community verification closed');
  assert.equal(Date.parse(closed.at) - Date.parse(open.at), 48 * 3600 * 1000);
});

test('23 Nov transcript and draft: real names only, no Zoom links, emails or Zoom display names', async () => {
  const { readFileSync } = await import('node:fs');
  const files = ['src/data/listening-2026-11-23-transcript.json', 'src/data/sessions/2026-11-23-draft.json', 'src/data/sessions/2026-11-23-record.json'];
  for (const f of files) {
    const text = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /zoom\.us/i, f);
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.]+/, f);
    assert.doesNotMatch(text, /Laura Sanchez/, f);
  }
  const { turns, sections } = JSON.parse(readFileSync(new URL('../src/data/listening-2026-11-23-transcript.json', import.meta.url), 'utf8'));
  assert.equal(new Set(turns.map((t) => t.id)).size, turns.length);
  for (const t of turns) assert.match(t.id, /^t-\d+[a-h]?$/);
  assert.ok(sections.length > 5);
  const draft = JSON.parse(readFileSync(new URL('../src/data/sessions/2026-11-23-draft.json', import.meta.url), 'utf8'));
  assert.equal(draft.ballot.questions.length, draft.decisions.length);
  for (const q of draft.ballot.questions) assert.ok(q.options.includes('Abstain'), q.question);
  // Question 1 (host ruling, 25 Nov): the voting body (76, 19 votes) and the active voting body (28, 7 votes) are
  // counted separately, and the correction is dated and shown. 26 Nov: the last option changed from 25% to 75% of the
  // active voting body (host, during screening); its key (d) is unchanged.
  const q1 = draft.ballot.questions.find((q) => q.n === 1);
  assert.deepEqual(q1.options, ['No quorum', 'A minimum of 20 votes', '25% of the voting body', '75% of the active voting body', 'Abstain']);
  assert.match(q1.context, /the voting body is the 76 people/);
  assert.match(q1.context, /As of 25 November that is about 28 people/);
  assert.match(q1.context, /75% of the active voting body is 21 votes/);
  assert.doesNotMatch(q1.context, /active voting body today is the 76/);
  assert.match(q1.correction, /^Corrected by the host on 25 November, after the review closed/);
  assert.match(q1.correction, /Changed by the host on 26 November, during council screening/);
});

test('session labels name the meeting by date and title', async () => {
  const { meetingLabel, meetingShortDate, sessionSectionLabels } = await import('../src/lib/sessions/session-labels.ts');
  const m = { date: '2026-11-16', meetingTitle: 'Meeting agreements: how we decide', seriesTitle: 'DP Meta-Governance' };
  assert.equal(meetingShortDate(m.date), '16 Nov 2026');
  assert.equal(meetingLabel(m), 'Monday 16 Nov 2026, Meeting agreements: how we decide');
  const l = sessionSectionLabels(m);
  assert.equal(l.transcript, 'Transcript: Monday 16 Nov 2026, Meeting agreements: how we decide');
  assert.equal(l.draft, 'Meeting draft: 16 Nov 2026, Meeting agreements: how we decide, for review');
  assert.equal(l.origins, 'Origins of the voting questions');
  assert.equal(l.processText, 'How this meeting changed the process page');
});

test('a session page shows the session week, not the meeting date', async () => {
  const { sessionSectionLabels, sessionWeekLabel } = await import('../src/lib/sessions/session-labels.ts');
  assert.equal(sessionWeekLabel('2026-11-23'), 'November 23–29');
  assert.equal(sessionWeekLabel('2026-11-23', { year: true }), 'November 23–29, 2026');
  assert.equal(sessionWeekLabel('2026-11-30'), 'November 30 – December 6');
  assert.equal(sessionWeekLabel('2026-11-30', { year: true }), 'November 30 – December 6, 2026');
  assert.equal(sessionWeekLabel('2026-12-28'), 'December 28, 2026 – January 3, 2027');
  const l = sessionSectionLabels({ date: '2026-11-23', meetingTitle: 'Ballot results', seriesTitle: 'DP Listening' });
  assert.equal(l.vote, 'Vote on the November 23–29 ballot');
  assert.equal(l.chat, 'Session chat: November 23–29');
  // The meeting's own record keeps the meeting's date.
  assert.equal(l.transcript, 'Transcript: Monday 23 Nov 2026, Ballot results');
});

test('every phase step links to a section; "Voting open" jumps to the vote', async () => {
  const { DEFAULT_PHASE_ANCHORS, SESSION_PHASES, phaseCallToAction } = await import('../src/lib/sessions/session-phases.ts');
  for (const p of SESSION_PHASES) assert.ok(DEFAULT_PHASE_ANCHORS[p], p);
  assert.equal(DEFAULT_PHASE_ANCHORS['Voting open'], 'vote');
  assert.equal(phaseCallToAction('Voting open', { closesLabel: 'Sun 22 Nov, 8:00 PM PT' })?.anchor, 'vote');
});

test('Deepi context for a session carries the summary, the ballot and the transcript', async () => {
  const { sessionDeepiContext } = await import('../src/lib/sessions/session-deepi-context.ts');
  const c = sessionDeepiContext({
    meeting: { date: '2026-11-16', meetingTitle: 'Meeting agreements: how we decide', seriesTitle: 'S' },
    pagePath: NOV16,
    summary: ['A summary line.'],
    ballot: BALLOT_2026_11_16,
    turns: [{ t: 3723, speaker: 'Host', text: 'Hello.' }],
  });
  assert.match(c.title, /Meeting agreements/);
  assert.match(c.text, /A summary line\./);
  assert.match(c.text, new RegExp(BALLOT_2026_11_16.questions[0].question.slice(0, 20).replace(/[?.()]/g, '\\$&')));
  assert.match(c.text, /\[01:02:03\] Host: Hello\./);
});

test('the This week menu starts with the current session and ends with its hub', async () => {
  const { buildSiteNavLinks } = await import('../src/lib/siteNav.ts');
  const week = buildSiteNavLinks({ currentSessionHref: '/roundups/2026-11-23' }).find((l) => l.label === 'This week');
  assert.equal(week.children[0].href, '/roundups/2026-11-23');
  assert.equal(week.children[0].label, 'Current session');
  assert.equal(week.children.at(-1).href, '/this-week');
  assert.ok(week.children.length <= 6);
});

test('every listening session from 23 Nov on has its own review Google Doc (never shared between sessions)', () => {
  const le = DP_ROUNDUP_EVENTS.filter((e) => e.kind === 'gathering' && e.date >= '2026-11-23');
  assert.ok(le.length >= 4);
  for (const e of le) assert.match(e.reviewDocUrl ?? '', /^https:\/\/docs\.google\.com\/document\/d\/[\w-]+\/edit$/, e.date);
  assert.equal(new Set(le.map((e) => e.reviewDocUrl)).size, le.length);
  assert.ok(!le.some((e) => e.reviewDocUrl.includes('1iqZQpaBt')), 'the 16 Nov doc belongs to 16 Nov only');
});

test('30 Nov has its own page: review opened Mon 30 Nov 8:40 PM PT, its schedule from reviewSchedule, its own chat', async () => {
  const { SESSION_2026_11_30 } = await import('../src/data/sessions/2026-11-30.ts');
  const { isDraftVisible, phaseRows } = await import('../src/lib/sessions/session-phases.ts');
  const { SESSION_CHAT_SLUGS } = await import('../src/lib/sessions/session-chat-core.ts');
  const { SESSION_OCCURRENCES } = await import('../src/data/sessions/occurrences.ts');
  const nov30 = DP_ROUNDUP_EVENTS.find((e) => e.date === '2026-11-30');
  assert.equal(nov30.pageHref, `/events/${SESSION_2026_11_30.slug}`);
  assert.equal(nov30.chatAnchor, 'session-chat');
  assert.equal(nov30.meetingTitle, SESSION_2026_11_30.meetingTitle);
  assert.equal(nov30.seriesTitle, SESSION_2026_11_30.title);
  assert.deepEqual(nov30.ballotResults, { slug: 'listening-2026-11-23', pageHref: '/events/listening-2026-11-23', heading: 'Results of the 23 November ballot' });
  const { reviewSchedule } = await import('../src/lib/sessions/review-schedule.ts');
  assert.equal(SESSION_2026_11_30.draftVisibleAt, '2026-12-01T04:40:00Z');
  assert.deepEqual(SESSION_2026_11_30.phaseHistory.slice(1), reviewSchedule(SESSION_2026_11_30.draftVisibleAt));
  assert.equal(isDraftVisible(SESSION_2026_11_30, new Date('2026-12-01T04:39:59Z')), false);
  assert.equal(isDraftVisible(SESSION_2026_11_30, new Date('2026-12-01T04:40:00Z')), true);
  assert.equal(phaseRows(SESSION_2026_11_30, new Date('2026-12-01T00:00:00Z')).current, 'Preparing the draft');
  assert.equal(phaseRows(SESSION_2026_11_30, new Date('2026-12-02T00:00:00Z')).current, 'Community verification open');
  assert.ok(SESSION_CHAT_SLUGS.includes(SESSION_2026_11_30.slug));
  assert.ok(SESSION_OCCURRENCES.includes(SESSION_2026_11_30));
});

test('30 Nov transcript and draft: real names only, no Zoom links, emails, phone numbers or Zoom display names', async () => {
  const { readFileSync } = await import('node:fs');
  const files = ['src/data/listening-2026-11-30-transcript.json', 'src/data/sessions/2026-11-30-draft.json', 'src/data/sessions/2026-11-30-record.json', 'src/app/events/[slug]/page.tsx'];
  for (const f of files) {
    const text = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /zoom\.us/i, f);
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.]+/, f);
    assert.doesNotMatch(text, /Laura Sanchez|iPhone|\+\d{6,}|\d{3}\.\d{3}\.\d{4}/, f);
  }
  const { turns, sections } = JSON.parse(readFileSync(new URL('../src/data/listening-2026-11-30-transcript.json', import.meta.url), 'utf8'));
  assert.equal(new Set(turns.map((t) => t.id)).size, turns.length);
  for (const t of turns) assert.match(t.id, /^t-\d+[a-h]?$/);
  assert.ok(sections.length > 5);
  const draft = JSON.parse(readFileSync(new URL('../src/data/sessions/2026-11-30-draft.json', import.meta.url), 'utf8'));
  assert.equal(draft.ballot.questions.length, draft.decisions.length);
  for (const q of draft.ballot.questions) assert.ok(q.options.includes('Abstain'), q.question);
});
