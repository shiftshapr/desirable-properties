// 28 Dec ballot: the draft's 4 questions verbatim (1 and 2 carried on from the 21 Dec ballot, below quorum), no times until the review opens (the session state), then times from
// the opening: council screening after the review, and the vote for the voting period in the process settings.
// Approval rule, quorum and voting hours come from the process settings, never typed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BALLOT_2026_12_28 as DEF, QUORUM_2026_12_28, VOTING_BODY_2026_12_28 } from '../src/data/sessions/2026-12-28-ballot.ts';
import { BALLOT_2026_12_21 } from '../src/data/sessions/2026-12-21-ballot.ts';
import { SESSION_2026_12_28 as SESSION } from '../src/data/sessions/2026-12-28.ts';
import { resolvedSession, SESSION_ENTRIES } from '../src/data/sessions/registry.ts';
import { checkDefinition } from '../src/lib/ballots/ballot-core.ts';
import { setting } from '../src/lib/process-settings.ts';
import { quorumVotes } from '../src/lib/process-settings-core.ts';
import { SESSION_CHAT_SLUGS } from '../src/lib/sessions/session-chat-core.ts';
import { DP_ROUNDUP_EVENTS } from '../src/lib/dp-roundups.ts';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const draft = JSON.parse(read('src/data/sessions/2026-12-28-draft.json'));
const H = 3_600_000;

test('the 4 draft questions, verbatim: text, options, labels and context notes', () => {
  assert.equal(DEF.questions.length, draft.ballot.questions.length);
  draft.ballot.questions.forEach((d, i) => {
    const q = DEF.questions[i];
    assert.equal(q.key, `q${d.n}`);
    assert.equal(q.n, d.n);
    assert.equal(q.question, d.question);
    assert.equal(q.context, d.context);
    assert.deepEqual(q.options.map((o) => o.label), d.options);
    assert.equal(q.label, d.label ?? undefined);
    assert.equal(q.kind === 'approval', d.multi === true, q.key);
  });
  assert.deepEqual(DEF.questions.map((q) => q.kind), ['yes_no', 'yes_no', 'yes_no', 'yes_no']);
  // Carried on from 21 Dec word for word, so the votes compare.
  for (const k of ['q1', 'q2']) {
    const a = DEF.questions.find((q) => q.key === k);
    const b = BALLOT_2026_12_21.questions.find((q) => q.key === k);
    assert.equal(a.question, b.question, k);
    assert.deepEqual(a.options, b.options, k);
  }
  assert.equal(DEF.slug, SESSION.slug);
  assert.equal(DEF.pagePath, `/events/${SESSION.slug}`);
  assert.equal(DEF.voterBody, BALLOT_2026_12_21.voterBody);
});

test('rules from the process settings: approval, quorum and voting hours', () => {
  const rule = setting('approvalRule');
  assert.equal(DEF.approval, rule.rule === 'two_tier' ? 'two_tier' : 'plurality');
  if (rule.rule === 'two_tier') assert.deepEqual(DEF.twoTier, { passPercent: rule.passPercent, openPercent: rule.openPercent });
  assert.equal(QUORUM_2026_12_28, quorumVotes(setting('quorum'), VOTING_BODY_2026_12_28));
  if (QUORUM_2026_12_28 != null) assert.deepEqual(DEF.quorum, { votes: QUORUM_2026_12_28, votingBody: VOTING_BODY_2026_12_28 });
  assert.ok(DEF.rules.some((r) => r.includes(`${setting('votingPeriodHours')} hours`)));
});

test('no times in the file: no draftVisibleAt, no opensAt/closesAt, one phase entry', () => {
  assert.equal(SESSION.draftVisibleAt, undefined);
  assert.equal(DEF.opensAt, undefined);
  assert.equal(DEF.closesAt, undefined);
  assert.deepEqual(SESSION.phaseHistory.map((p) => [p.phase, p.by]), [['Preparing the draft', 'Claude']]);
  const src = read('src/data/sessions/2026-12-28-ballot.ts') + read('src/data/sessions/2026-12-28.ts');
  assert.ok(!/^\s*(opensAt|closesAt|draftVisibleAt)\s*:|OPENED_AT|reviewSchedule\(|\d{4}-\d{2}-\d{2}T(?!18:00|19:31|20:07)/m.test(src), 'no times or opening in code');
});

test('registered: last in SESSION_ENTRIES with its draft questions, chat slug, roundup page', () => {
  const last = SESSION_ENTRIES.at(-1);
  assert.equal(last.occurrence, SESSION);
  assert.equal(last.ballot, DEF);
  assert.deepEqual(last.draftQuestions, draft.ballot.questions);
  assert.equal(last.screening, undefined);
  assert.ok(SESSION_CHAT_SLUGS.includes(SESSION.slug));
  const ev = DP_ROUNDUP_EVENTS.find((e) => e.date === SESSION.date);
  assert.equal(ev.pageHref, `/events/${SESSION.slug}`);
  assert.equal(ev.meetingTitle, SESSION.meetingTitle);
  assert.ok(ev.reviewDocUrl);
});

test('with no host action it opens by itself at 8 PM PT on the meeting day; a store opening also follows the clock', () => {
  const s0 = resolvedSession(SESSION.slug, []);
  assert.equal(s0.openedFrom, 'auto');
  assert.equal(s0.occurrence.draftVisibleAt, '2026-12-29T04:00:00Z');
  const at = '2026-12-29T04:40:00.000Z';
  const ev = { id: 'e1', slug: SESSION.slug, action: 'open_review', at, by: 'Daveed Benjamin', note: null, createdAt: '2026-12-29T04:41:00Z' };
  const s = resolvedSession(SESSION.slug, [ev]);
  assert.equal(s.openedFrom, 'store');
  assert.equal(s.occurrence.draftVisibleAt, at);
  assert.ok(Date.parse(s.screening.closesAt) > Date.parse(at));
  assert.equal(s.ballot.opensAt, s.screening.closesAt);
  assert.equal(Date.parse(s.ballot.closesAt) - Date.parse(s.ballot.opensAt), setting('votingPeriodHours', s.ballot.opensAt) * H);
  assert.deepEqual(checkDefinition(s.ballot), []);
});

test('question 4 governs the quorum: if it passes, no quorum; it waits for a second', async () => {
  const { checkGoverns, unlinkedSettingQuestions } = await import('../src/lib/process-settings-core.ts');
  const q4 = DEF.questions.find((q) => q.key === 'q4');
  assert.deepEqual(q4.governs, { setting: 'quorum', ifPassed: { kind: 'none' } });
  assert.deepEqual(unlinkedSettingQuestions(DEF), []);
  assert.deepEqual(checkGoverns(JSON.parse(read('src/data/process-settings.json')), [DEF]), []);
  const d4 = draft.ballot.questions.find((q) => q.n === 4);
  assert.equal(d4.needsSecond, true);
  assert.equal(d4.proposer, 'Rick Botelho');
  assert.ok(!draft.ballot.questions.filter((q) => q.n !== 4).some((q) => q.needsSecond));
});

test('no handles, emails, phone numbers or Zoom links in the ballot, draft or record', () => {
  const text = JSON.stringify(DEF) + read('src/data/sessions/2026-12-28-draft.json') + read('src/data/sessions/2026-12-28-record.json') + read('src/data/listening-2026-12-28-transcript.json');
  assert.ok(!/zoom\.us|@[a-z0-9-]+\.[a-z]|Sanchez|instagram|whatsapp\.com|\+\d{6,}/i.test(text));
});
