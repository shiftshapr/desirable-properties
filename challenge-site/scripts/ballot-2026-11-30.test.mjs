// 30 Nov ballot: the draft's 9 questions verbatim, opening and closing by the clock at the council screening close
// (times from reviewTimes(draftVisibleAt)), held-back questions shown and never votable, the two-tier approval rule
// (16 Nov ballot), the quorum (23 Nov ballot), and the phase labels that follow the clock with no release at the close.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BALLOT_2026_11_30 as DEF, QUORUM_2026_11_30, VOTING_BODY_2026_11_30 } from '../src/data/sessions/2026-11-30-ballot.ts';
import { BALLOT_2026_11_16 } from '../src/data/sessions/2026-11-16-ballot.ts';
import { SESSION_BALLOTS } from '../src/data/sessions/ballots.ts';
import { SESSION_2026_11_30 as SESSION } from '../src/data/sessions/2026-11-30.ts';
import { reviewTimes } from '../src/lib/sessions/review-schedule.ts';
import {
  applyApproval,
  checkDefinition,
  effectiveStatus,
  handleBallotGet,
  handleBallotPost,
  outcomeText,
  quorumText,
  tallyBallot,
  twoTierResult,
} from '../src/lib/ballots/ballot-core.ts';
import { applyScreening } from '../src/lib/ballots/ballot-screening-core.ts';
import { screenQuestions, screeningDefinition } from '../src/lib/screening/screening-core.ts';
import { QUORUM_SHARE_OF_VOTING_BODY, SCREENING_HOURS, VOTING_PERIOD_HOURS } from '../src/lib/sessions/session-rules.ts';
import { phaseCallToAction, phaseNowLabel, phasePillLabel, phaseRows, draftBallotBanner } from '../src/lib/sessions/session-phases.ts';
import { currentSession } from '../src/lib/current-session.ts';

const draft = JSON.parse(readFileSync(new URL('../src/data/sessions/2026-11-30-draft.json', import.meta.url), 'utf8'));
const reviewClose = SESSION.phaseHistory.find((e) => e.phase === 'Community verification closed');
const SCREENING = screeningDefinition({
  slug: SESSION.slug,
  draftVisibleAt: SESSION.draftVisibleAt,
  reviewClosesAt: reviewClose.at,
  hours: SCREENING_HOURS,
  questions: draft.ballot.questions,
});

const BEFORE = new Date('2026-12-04T04:39:59Z');
const OPEN = new Date('2026-12-04T04:40:00Z');
const MID = new Date('2026-12-05T12:00:00Z');
const CLOSE = new Date('2026-12-07T04:40:00Z');

const objection = (id, q, name, created, withdrawn = null) => ({
  id,
  question_key: q,
  member_user_id: `gh-${id}`,
  member_name: name,
  reason: `Reason ${id}: needs more work first.`,
  created_at: created,
  withdrawn_at: withdrawn,
});

test('the 9 draft questions, verbatim: text, Yes/No/Abstain options, labels and context notes', () => {
  assert.deepEqual(checkDefinition(DEF), []);
  assert.equal(DEF.questions.length, 9);
  draft.ballot.questions.forEach((d, i) => {
    const q = DEF.questions[i];
    assert.equal(q.key, `q${d.n}`);
    assert.equal(q.n, d.n);
    assert.equal(q.question, d.question);
    assert.equal(q.context, d.context);
    assert.equal(q.correction, d.correction);
    assert.deepEqual(q.options.map((o) => o.label), d.options);
    assert.equal(q.label, d.label ?? undefined);
  });
  assert.deepEqual(DEF.questions.map((q) => q.kind), Array(9).fill('yes_no'));
  assert.deepEqual(DEF.questions.map((q) => q.label ?? null), [null, null, ...Array(5).fill('Participant proposal'), null, null]);
});

test('quorum: 25% of the voting body (23 Nov ballot, question 1), stated in the rules', () => {
  assert.equal(QUORUM_2026_11_30, Math.ceil(VOTING_BODY_2026_11_30 * QUORUM_SHARE_OF_VOTING_BODY));
  assert.equal(QUORUM_2026_11_30, 19);
  assert.ok(DEF.rules.some((r) => r.startsWith('Quorum: 25% of the voting body') && r.includes('19 votes') && r.includes('carry on to the next week')));
  assert.ok(!DEF.rules.some((r) => /Quorum: none/.test(r)));
});

test('same voter body and eligibility as 16 Nov; registered by page slug; no handles or Zoom links', () => {
  assert.equal(DEF.voterBody, BALLOT_2026_11_16.voterBody);
  assert.equal(DEF.rules[0], BALLOT_2026_11_16.rules[0]);
  assert.equal(DEF.slug, SESSION.slug);
  assert.equal(DEF.pagePath, `/events/${SESSION.slug}`);
  assert.equal(SESSION_BALLOTS[DEF.slug], DEF);
  assert.equal(SESSION_BALLOTS[BALLOT_2026_11_16.slug], BALLOT_2026_11_16);
  const text = JSON.stringify(DEF);
  assert.doesNotMatch(text, /zoom\.us|@[a-z0-9]|Laura Sanchez|constitutional/i);
});

test('window: opens at the council screening close, closes 72 hours later (voted rules)', () => {
  assert.equal(DEF.screenedBy, SCREENING.slug);
  assert.equal(DEF.opensAt, SCREENING.closesAt);
  assert.equal(DEF.opensAt, SCREENING.closesAt);
  const t = reviewTimes(SESSION.draftVisibleAt);
  assert.equal(new Date(DEF.opensAt).getTime(), new Date(t.screeningCloses).getTime());
  assert.equal(new Date(DEF.closesAt).getTime(), new Date(t.votingCloses).getTime());
  assert.equal(DEF.opensAt, '2026-12-04T04:40:00.000Z');
  assert.equal(new Date(DEF.closesAt).getTime() - new Date(DEF.opensAt).getTime(), VOTING_PERIOD_HOURS * 3600_000);
  assert.equal(DEF.closesAt, '2026-12-07T04:40:00.000Z');
  assert.ok(DEF.rules.some((r) => r.includes(`${SCREENING_HOURS} hours after the review`)));
  assert.ok(DEF.rules.some((r) => r.startsWith(`Voting lasts ${VOTING_PERIOD_HOURS} hours`)));
  assert.equal(DEF.approval, 'two_tier');
});

test('opening and closing by the clock, with no release at the close', () => {
  assert.equal(effectiveStatus(DEF, null, new Date('2026-12-03T12:00:00Z')), 'not_open');
  assert.equal(effectiveStatus(DEF, null, BEFORE), 'not_open');
  assert.equal(effectiveStatus(DEF, null, OPEN), 'open');
  assert.equal(effectiveStatus(DEF, null, new Date('2026-12-07T04:39:59Z')), 'open');
  assert.equal(effectiveStatus(DEF, null, CLOSE), 'closed');
  // An override can only stop early or publish; it never opens before the screening close.
  assert.equal(effectiveStatus(DEF, { status: 'open', publishedAt: null }, BEFORE), 'not_open');
});

test('screening: nothing votable before the close; with no objection all 9 go to the ballot as drafted', () => {
  assert.deepEqual(applyScreening(DEF, screenQuestions(SCREENING, [], BEFORE), BEFORE), { state: 'pending' });
  const r = applyScreening(DEF, screenQuestions(SCREENING, [], OPEN), OPEN);
  assert.equal(r.state, 'ready');
  assert.equal(r.votable.questions.length, 9);
  assert.deepEqual(r.heldBack, []);
  assert.deepEqual(r.votable.questions, DEF.questions);
});

test('screening: a question with a standing objection at the close is held back with its reasons and not votable', () => {
  const rows = [
    objection('a', 'q5', 'Leandra Preston', '2026-12-03T10:00:00.000Z'),
    objection('b', 'q5', 'Phahsa', '2026-12-03T11:00:00.000Z'),
    objection('c', 'q3', 'Phahsa', '2026-12-03T09:00:00.000Z', '2026-12-03T09:30:00.000Z'), // withdrawn before the close
    objection('d', 'q8', 'Leandra Preston', '2026-12-03T12:00:00.000Z', '2026-12-04T05:00:00.000Z'), // withdrawn after: still stands
    objection('e', 'q2', 'Leandra Preston', '2026-12-04T04:40:00.000Z'), // made at the close: ignored
    objection('f', 'q4', 'Phahsa', '2026-12-05T00:00:00.000Z'), // made after the close: ignored
  ];
  const r = applyScreening(DEF, screenQuestions(SCREENING, rows, OPEN), OPEN);
  assert.equal(r.state, 'ready');
  assert.deepEqual(r.heldBack.map((h) => [h.key, h.n]), [['q5', 5], ['q8', 8]]);
  assert.deepEqual(r.heldBack[0].objections.map((o) => o.name), ['Leandra Preston', 'Phahsa']);
  assert.match(r.heldBack[0].objections[0].reason, /needs more work/);
  assert.deepEqual(r.votable.questions.map((q) => q.key), ['q1', 'q2', 'q3', 'q4', 'q6', 'q7', 'q9']);
  assert.deepEqual(r.votable.questions.map((q) => q.n), [1, 2, 3, 4, 5, 6, 7], 'renumbered for the store');
  assert.deepEqual(checkDefinition(r.votable), []);
  // Fixed at the close: the same rows read later give the same ballot.
  assert.deepEqual(applyScreening(DEF, screenQuestions(SCREENING, rows, MID), MID), r);
});

test('screening: fails closed when an outcome is missing or still pending after the close', () => {
  const partial = screenQuestions(SCREENING, [], OPEN).slice(0, 8);
  assert.throws(() => applyScreening(DEF, partial, OPEN), /no final screening outcome for q9/);
  const pending = screenQuestions(SCREENING, [], BEFORE); // outcomes computed before the close
  assert.throws(() => applyScreening(DEF, pending, OPEN), /no final screening outcome/);
});

/* ---------------- API with screening ---------------- */

const ADA = { userId: 'u-ada', username: 'ada', displayName: 'Ada' };

function deps({ now, rows = [], viewer = () => ADA, override = null, resolveFails = false }) {
  const saved = [];
  const votes = new Map();
  return {
    saved,
    votes,
    deps: {
      readSession: async () => viewer(),
      getDefinition: (slug) => (slug === DEF.slug ? DEF : null),
      getOverride: async () => override,
      resolve: async (def, at) => {
        if (resolveFails) throw new Error('Gov Hub signal rows: 503');
        return applyScreening(def, screenQuestions(SCREENING, rows, at), at);
      },
      myVotes: async (_s, uid) => Object.fromEntries([...votes].filter(([k]) => k.startsWith(`${uid}|`)).map(([k, v]) => [k.split('|')[1], v])),
      saveVotes: async (def, uid, v) => {
        saved.push(def);
        for (const [q, o] of Object.entries(v)) votes.set(`${uid}|${q}`, o);
        return { ok: true, savedAt: at(now) };
      },
      resultRows: async () => [...votes].map(([k, o]) => ({ user_id: k.split('|')[0], question_key: k.split('|')[1], option_key: o })),
      allowHit: () => true,
      now: () => now,
    },
  };
}
const at = (d) => d.toISOString();
const post = (votes) =>
  new Request(`http://x/api/ballots/${DEF.slug}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ votes }) });
const HELD_Q5 = [objection('a', 'q5', 'Leandra Preston', '2026-12-03T10:00:00.000Z')];

test('API: no vote before the screening close; at the close a signed-in account votes on the questions that went forward', async () => {
  assert.equal((await handleBallotPost(post({ q2: 'yes' }), DEF.slug, deps({ now: BEFORE }).deps)).status, 409);
  const d = deps({ now: OPEN, rows: HELD_Q5 });
  const res = await handleBallotPost(post({ q1: 'yes', q2: 'yes', q9: 'no' }), DEF.slug, d.deps);
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).votes, { q1: 'yes', q2: 'yes', q9: 'no' });
  assert.equal(d.saved[0].questions.length, 8, 'the store gets the votable definition only');
  assert.equal((await handleBallotPost(post({ q2: 'no' }), DEF.slug, deps({ now: CLOSE }).deps)).status, 409);
  assert.equal((await handleBallotPost(post({ q2: 'no' }), DEF.slug, deps({ now: MID, viewer: () => null }).deps)).status, 401);
});

test('API: a held-back question is refused; an unreadable screening record pauses voting (503), never "no objections"', async () => {
  const held = await handleBallotPost(post({ q5: 'yes' }), DEF.slug, deps({ now: MID, rows: HELD_Q5 }).deps);
  assert.equal(held.status, 400);
  assert.match((await held.json()).error, /Unknown question/);
  const mixed = deps({ now: MID, rows: HELD_Q5 });
  assert.equal((await handleBallotPost(post({ q4: 'yes', q5: 'no' }), DEF.slug, mixed.deps)).status, 400);
  assert.equal(mixed.votes.size, 0, 'nothing saved from a ballot that names a held-back question');
  const down = await handleBallotPost(post({ q2: 'yes' }), DEF.slug, deps({ now: MID, resolveFails: true }).deps);
  assert.equal(down.status, 503);
  assert.equal((await down.json()).code, 'unavailable');
});

test('API GET: held-back questions with reasons and the votable keys are public; no account ids', async () => {
  const body = await (await handleBallotGet(DEF.slug, deps({ now: MID, rows: HELD_Q5, viewer: () => null }).deps)).json();
  assert.equal(body.ballot.status, 'open');
  assert.deepEqual(body.ballot.questions, ['q1', 'q2', 'q3', 'q4', 'q6', 'q7', 'q8', 'q9']);
  assert.deepEqual(body.ballot.heldBack.map((h) => [h.key, h.n, h.objections[0].name]), [['q5', 5, 'Leandra Preston']]);
  assert.ok(!JSON.stringify(body).includes('gh-a'));
  const before = await (await handleBallotGet(DEF.slug, deps({ now: BEFORE }).deps)).json();
  assert.equal(before.ballot.status, 'not_open');
  assert.deepEqual(before.ballot.heldBack, []);
});

/* ---------------- counting ---------------- */

test('two-tier rule (16 Nov, question 4): 60% or more Yes passes, 50% to under 60% stays open for review, under 50% fails', () => {
  assert.equal(twoTierResult(3, 2), 'passed'); // 60%
  assert.equal(twoTierResult(59, 41), 'open_for_review');
  assert.equal(twoTierResult(1, 1), 'open_for_review'); // 50%
  assert.equal(twoTierResult(49, 51), 'not_passed');
  assert.equal(twoTierResult(0, 0), 'not_passed');
});

test('published results: two-tier for Yes/No, draft numbers kept with a held-back question', async () => {
  const d = deps({ now: new Date('2026-12-08T00:00:00Z'), rows: HELD_Q5, override: { status: 'published', publishedAt: '2026-12-07T18:00:00Z' } });
  // q2: 3 Yes 2 No (60%) passes; q3: 11 Yes 9 No (55%) open; q4: 2 Yes 3 No fails; q1: Yes and Abstain; q9: a tie.
  const cast = { q2: ['yes', 'yes', 'yes', 'no', 'no'], q4: ['yes', 'yes', 'no', 'no', 'no'], q1: ['yes', 'yes', 'no', 'abstain'], q9: ['yes', 'no'] };
  for (const [q, opts] of Object.entries(cast)) opts.forEach((o, i) => d.votes.set(`v${i}|${q}`, o));
  for (let i = 0; i < 20; i++) d.votes.set(`w${i}|q3`, i < 11 ? 'yes' : 'no');
  const body = await (await handleBallotGet(DEF.slug, d.deps)).json();
  const by = Object.fromEntries(body.results.questions.map((q) => [q.key, q]));
  assert.equal(by.q5, undefined, 'a held-back question has no result');
  assert.equal(by.q6.n, 6, 'draft number, not the renumbered 5');
  assert.equal(by.q2.outcome.result, 'passed');
  assert.equal(by.q3.outcome.result, 'open_for_review');
  assert.equal(outcomeText(by.q3), 'Kept open for review (11 Yes, 9 No)');
  assert.equal(by.q4.outcome.result, 'not_passed');
  assert.equal(by.q1.outcome.result, 'passed');
  assert.equal(by.q9.outcome.result, 'open_for_review', 'a 50% tie stays open for review');
});

test('a store that counts by plurality (Gov Hub) is re-read with the two-tier rule; 16 Nov stays plurality', () => {
  const r = tallyBallot(DEF, [
    { question_key: 'q2', option_key: 'yes', user_id: 'a' },
    { question_key: 'q2', option_key: 'no', user_id: 'b' },
  ]);
  assert.equal(r.questions.find((q) => q.key === 'q2').outcome.counted.result, 'open_for_review', '2 voters: below quorum, counted under two-tier');
  const plurality = { slug: DEF.slug, voters: 2, questions: [{ ...r.questions[1], outcome: { result: 'passed', yes: 1, no: 1 } }] };
  assert.equal(applyApproval(DEF, plurality).questions[0].outcome.counted.result, 'open_for_review');
  assert.equal(applyApproval(BALLOT_2026_11_16, plurality).questions[0].outcome.result, 'passed');
});

/* ---------------- phase pill, banner and call to action follow the clock ---------------- */

const clockAt = (iso) => {
  const now = new Date(iso);
  const { current } = phaseRows(SESSION, now);
  const clock = { now, screeningClosesAt: SCREENING.closesAt, votingClosesAt: DEF.closesAt };
  return {
    current,
    pill: phasePillLabel(current, clock),
    now: phaseNowLabel(current, clock),
    cta: phaseCallToAction(current, { closesLabel: 'Sun 6 Dec', ...clock }),
    banner: draftBallotBanner(current, clock, { reviewHours: 48, votingHours: 72 }),
  };
};

test('phases: screening until the close, then voting open until Sun 6 Dec 8:40 PM PT, then closed', () => {
  assert.equal(clockAt('2026-12-03T12:00:00Z').pill, 'Council screening until Thu, Dec 3, 8:40 PM PT');
  const open = clockAt('2026-12-04T04:40:00Z');
  assert.equal(open.current, 'Voting open');
  assert.equal(open.pill, 'Voting open until Sun, Dec 6, 8:40 PM PT');
  assert.equal(open.cta.anchor, 'vote');
  assert.match(open.cta.text, /^Voting is open until/);
  assert.match(open.banner, /^Voting is open until Sunday 6 December, 8:40 PM Pacific\./);
  const closed = clockAt('2026-12-07T04:40:00Z');
  assert.equal(closed.current, 'Voting open', '"Decision recorded" needs an entry when the results are published');
  assert.equal(closed.pill, 'Voting closed: results to follow');
  // The tracker's "Now:" line reads "Now: Voting closed. Results to follow.", never "Voting open. Voting has closed."
  assert.equal(`Now: ${closed.now}. ${closed.cta.text}`, 'Now: Voting closed. Results to follow.');
  assert.equal(`Now: ${open.now}.`, 'Now: Voting open.');
  assert.equal(phaseNowLabel('Council screening', { now: CLOSE, votingClosesAt: DEF.closesAt }), 'Council screening');
  assert.match(closed.banner, /^Voting closed Sunday 6 December, 8:40 PM Pacific/);
  const entries = SESSION.phaseHistory.filter((e) => ['Ready for voting', 'Voting open'].includes(e.phase));
  assert.deepEqual(entries.map((e) => [e.phase, new Date(e.at).toISOString(), e.scheduled]), [
    ['Ready for voting', DEF.opensAt, true],
    ['Voting open', DEF.opensAt, true],
  ]);
});

test('the menu points at the 30 Nov page through screening, voting and until its results are on the next session', () => {
  assert.equal(currentSession(new Date('2026-12-03T23:36:00Z')).href, DEF.pagePath); // council screening
  assert.equal(currentSession(new Date('2026-12-04T04:40:00Z')).href, DEF.pagePath);
  assert.equal(currentSession(new Date('2026-12-07T04:39:59Z')).href, DEF.pagePath);
  // Vote closed and the 7 Dec entry carries the 30 Nov results (ballotResults): the cycle is over, and the menu
  // points at the 7 Dec session from the close.
  assert.equal(currentSession(new Date('2026-12-07T04:40:00Z')).href, '/events/listening-2026-12-07');
  assert.notEqual(currentSession(new Date('2026-12-07T18:00:00Z')).href, DEF.pagePath);
});

/* ---------------- quorum (23 Nov ballot, question 1) ---------------- */

const votesFrom = (n, q = 'q1', opt = 'yes') => Array.from({ length: n }, (_, i) => ({ user_id: `u${i}`, question_key: q, option_key: opt }));

test('quorum: 18 voters is below the 19-vote quorum: every question carries on, counts and counted outcome kept', () => {
  assert.deepEqual(DEF.quorum, { votes: 19, votingBody: 76 });
  const r = tallyBallot(DEF, [...votesFrom(18), ...votesFrom(3, 'q2', 'no')]);
  assert.equal(r.voters, 18);
  assert.deepEqual(r.quorum, { required: 19, votingBody: 76, met: false });
  const q1 = r.questions.find((q) => q.key === 'q1');
  assert.deepEqual(q1.outcome, { result: 'below_quorum', counted: { result: 'passed', yes: 18, no: 0 } });
  assert.equal(q1.options.find((o) => o.key === 'yes').votes, 18);
  assert.equal(outcomeText(q1), 'Carried on to next week, below quorum (count: Passed (18 Yes, 0 No))');
  assert.equal(r.questions.find((q) => q.key === 'q2').outcome.counted.result, 'not_passed');
  assert.deepEqual(r.questions.find((q) => q.key === 'q9').outcome, { result: 'no_votes' });
  assert.match(quorumText(r), /^Below quorum: 18 voted, 19 needed \(25% of the voting body of 76\)\. Every question carries on to the next week\.$/);
});

test('quorum: 19 voters meets it; the two-tier rule decides as usual', () => {
  const r = tallyBallot(DEF, [...votesFrom(11), ...votesFrom(8, 'q1', 'no').map((v) => ({ ...v, user_id: `n${v.user_id}` }))]);
  assert.equal(r.voters, 19);
  assert.equal(r.quorum.met, true);
  assert.deepEqual(r.questions[0].outcome, { result: 'open_for_review', yes: 11, no: 8 });
  assert.match(quorumText(r), /^Quorum met: 19 voted, 19 needed/);
});

test('quorum: applying the rules again (the store path) gives the same results; earlier ballots have none', () => {
  const r = tallyBallot(DEF, votesFrom(6));
  assert.deepEqual(applyApproval(DEF, applyApproval(DEF, r)), r);
  const old = tallyBallot(BALLOT_2026_11_16, []);
  assert.equal(old.quorum, undefined);
  assert.equal(quorumText(old), null);
});

test('quorum: published results through the API say below quorum', async () => {
  const d = deps({ now: new Date('2026-12-08T00:00:00Z'), override: { status: 'published', publishedAt: '2026-12-07T18:00:00Z' } });
  for (let i = 0; i < 6; i++) d.votes.set(`v${i}|q1`, 'yes');
  const body = await (await handleBallotGet(DEF.slug, d.deps)).json();
  assert.deepEqual(body.results.quorum, { required: 19, votingBody: 76, met: false });
  assert.equal(body.results.questions[0].outcome.result, 'below_quorum');
});

// Countdown and quorum line above the vote (kept in its own file; run with this ballot's tests).
import './ballot-countdown.test.mjs';
