// Ballot option provenance (src/data/sessions/option-provenance.ts): outcomes match the published 16 Nov results,
// real names only, every claim has evidence that exists, and no seconder without evidence.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { test } from 'node:test';
import { BALLOT_2026_11_16 } from '../src/data/sessions/2026-11-16-ballot.ts';
import { BALLOT_2026_11_23 } from '../src/data/sessions/2026-11-23-ballot.ts';
import { BALLOT_2026_11_30 } from '../src/data/sessions/2026-11-30-ballot.ts';
import { BALLOT_2026_12_07 } from '../src/data/sessions/2026-12-07-ballot.ts';
import { BALLOT_2026_12_14 } from '../src/data/sessions/2026-12-14-ballot.ts';
import { BALLOT_2026_12_21 } from '../src/data/sessions/2026-12-21-ballot.ts';
import { OPTION_PROVENANCE as R } from '../src/data/sessions/option-provenance.ts';
import { draftOptionKey, evidenceHref, evidenceLabel, namesOn, outcomeText, publicProvenance, seconds, withScreening } from '../src/lib/sessions/option-provenance-core.ts';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const results = JSON.parse(read('src/data/sessions/2026-11-16-results.json')).results;
const draft23 = JSON.parse(read('src/data/sessions/2026-11-23-draft.json'));
const draft30 = JSON.parse(read('src/data/sessions/2026-11-30-draft.json'));
const results23 = JSON.parse(read('src/data/sessions/2026-11-23-results.json')).results;
const results30 = JSON.parse(read('src/data/sessions/2026-11-30-results.json')).results;
const draft07 = JSON.parse(read('src/data/sessions/2026-12-07-draft.json'));
const results07 = JSON.parse(read('src/data/sessions/2026-12-07-results.json')).results;
const draft14 = JSON.parse(read('src/data/sessions/2026-12-14-draft.json'));
const results14 = JSON.parse(read('src/data/sessions/2026-12-14-results.json')).results;
const draft21 = JSON.parse(read('src/data/sessions/2026-12-21-draft.json'));
const results21 = JSON.parse(read('src/data/sessions/2026-12-21-results.json')).results;
const draft28 = JSON.parse(read('src/data/sessions/2026-12-28-draft.json'));
const TX = {
  'meta-governance-2026-11-16': JSON.parse(read('src/data/meta-governance-2026-11-16-transcript.json')),
  'listening-2026-11-23': JSON.parse(read('src/data/listening-2026-11-23-transcript.json')),
  'listening-2026-11-30': JSON.parse(read('src/data/listening-2026-11-30-transcript.json')),
  'listening-2026-12-07': JSON.parse(read('src/data/listening-2026-12-07-transcript.json')),
  'listening-2026-12-14': JSON.parse(read('src/data/listening-2026-12-14-transcript.json')),
  'listening-2026-12-21': JSON.parse(read('src/data/listening-2026-12-21-transcript.json')),
  'listening-2026-12-28': JSON.parse(read('src/data/listening-2026-12-28-transcript.json')),
};
const speakers = new Set(Object.values(TX).flatMap((t) => t.turns.map((x) => x.speaker)));
/** Named without speaking in a transcript: Markabadi (20 Nov walk-through, consented), Mike McGuire (by email). */
const NOT_SPEAKERS = new Set(['Markabadi', 'Mike McGuire']);

function evidenceOf(r) {
  return [
    r.proposerEvidence,
    r.presentedBy?.evidence,
    ...(r.contributors ?? []).map((c) => c.evidence),
    ...r.seconders.map((s) => s.evidence),
  ].filter(Boolean);
}

test('every 16 Nov ballot option has a record with the published outcome', () => {
  for (const q of BALLOT_2026_11_16.questions) {
    const res = results.questions.find((x) => x.key === q.key);
    for (const o of q.options.filter((x) => x.key !== 'abstain')) {
      const r = R.find((x) => x.id === `meta-governance-2026-11-16/${q.key}/${o.key}`);
      assert.ok(r, `${q.key}/${o.key} missing`);
      assert.equal(r.outcome.votes, res.options.find((x) => x.key === o.key).votes, r.id);
      assert.equal(r.outcome.ballots, res.ballots, r.id);
      const out = res.outcome;
      const expected =
        q.kind === 'yes_no'
          ? (out.result === 'passed') === (o.key === 'yes') ? 'approved' : 'not_approved'
          : out.result === 'winner'
            ? out.option === o.key ? 'approved' : 'not_approved'
            : out.options.includes(o.key) ? 'tie' : 'not_approved';
      assert.equal(r.status, expected, r.id);
    }
  }
  assert.deepEqual(R.filter((r) => r.status === 'tie').map((r) => r.id), [
    'meta-governance-2026-11-16/q5/b',
    'meta-governance-2026-11-16/q5/d',
  ]);
  assert.equal(outcomeText(R.find((r) => r.id === 'meta-governance-2026-11-16/q4/d')), 'Approved · 11 of 24 votes');
});

/** Status of an option from a published result: approved / not_approved / tie. */
function publishedStatus(q, o, res) {
  const out = res.outcome;
  return q.kind === 'yes_no'
    ? (out.result === 'passed') === (o.key === 'yes') ? 'approved' : 'not_approved'
    : out.result === 'winner'
      ? out.option === o.key ? 'approved' : 'not_approved'
      : out.options.includes(o.key) ? 'tie' : 'not_approved';
}

test('every 23 Nov draft ballot option has a record', () => {
  for (const q of draft23.ballot.questions)
    q.options.forEach((label, i) => {
      const key = draftOptionKey(label, i);
      if (!key) return;
      const r = R.find((x) => x.id === `listening-2026-11-23/q${q.n}/${key}`);
      assert.ok(r, `q${q.n}/${key}`);
      assert.equal(r.optionLabel, label);
    });
});

test('every 30 Nov draft ballot option has a record: same label and question as the draft', () => {
  for (const q of draft30.ballot.questions)
    q.options.forEach((label, i) => {
      const key = draftOptionKey(label, i);
      if (!key) return;
      const r = R.find((x) => x.id === `listening-2026-11-30/q${q.n}/${key}`);
      assert.ok(r, `q${q.n}/${key}`);
      assert.equal(r.optionLabel, label);
      assert.equal(r.questionText, q.question, r.id);
    });
  // Seconders seen in the record: Daveed Benjamin seconded the outreach option; a second Zoom's transcript did not
  // record names nobody. Lord M.E.G.A Zion (named by Zoom's transcript, 00:53:53) proposed q4 and seconded q5.
  assert.deepEqual(R.find((r) => r.id === 'listening-2026-11-30/q3/yes').seconders.map((s) => [s.name, s.kind]), [['Daveed Benjamin', 'second']]);
  assert.deepEqual(R.find((r) => r.id === 'listening-2026-11-30/q2/yes').seconders, []);
  assert.equal(R.find((r) => r.id === 'listening-2026-11-30/q4/yes').proposer, 'Lord M.E.G.A Zion');
  assert.ok(R.find((r) => r.id === 'listening-2026-11-30/q5/yes').seconders.some((s) => s.name === 'Lord M.E.G.A Zion' && s.kind === 'second'));
});

test('every 7 Dec draft ballot option has a record: same label and question as the draft', () => {
  for (const q of draft07.ballot.questions)
    q.options.forEach((label, i) => {
      const key = draftOptionKey(label, i);
      if (!key) return;
      const r = R.find((x) => x.id === `listening-2026-12-07/q${q.n}/${key}`);
      assert.ok(r, `q${q.n}/${key}`);
      assert.equal(r.optionLabel, label);
      assert.equal(r.questionText, q.question, r.id);
    });
  // No one said "I second" in the 7 Dec meeting: spoken views are support, never a second.
  assert.ok(!R.some((r) => r.session === 'listening-2026-12-07' && r.seconders.some((s) => s.kind === 'second')));
  assert.equal(R.find((r) => r.id === 'listening-2026-12-07/q4/yes').proposer, 'Stefan Berres');
  assert.deepEqual(R.find((r) => r.id === 'listening-2026-12-07/q4/yes').seconders.map((s) => [s.name, s.kind]), [['Phahsa', 'support']]);
  assert.equal(R.find((r) => r.id === 'listening-2026-12-07/decided/book-club-rights-charter').status, 'decided_in_meeting');
  const ev = R.find((r) => r.id === 'listening-2026-12-07/q4/yes').proposerEvidence;
  assert.equal(evidenceLabel(ev), '7 Dec 01:16:21');
  assert.equal(evidenceHref(ev), '/events/listening-2026-12-07#t-4581');
  // Every transcript evidence links to its session page.
  for (const r of R) for (const e of evidenceOf(r)) if (e.kind === 'transcript') assert.ok(!evidenceHref(e).startsWith('undefined'), r.id);
  for (const a of ['what-are-we', 'members-in-principle', 'our-name'])
    assert.equal(R.find((r) => r.id === `listening-2026-12-07/agenda/${a}`).status, 'on_agenda', a);
});

test('names are real names: speakers in the transcripts (or the known exceptions), no emails, handles or "Laura Sanchez"', () => {
  for (const r of R)
    for (const n of namesOn(r)) {
      assert.ok(!/@|\.com|\bSanchez\b|Marco Botti|bitracer|Phahsa Ras/i.test(n), `${r.id}: ${n}`);
      assert.ok(speakers.has(n) || NOT_SPEAKERS.has(n), `${r.id}: ${n} is not a transcript speaker`);
    }
  const text = read('src/data/sessions/option-provenance.ts');
  assert.ok(!/Laura Sanchez|@[a-z0-9-]+\.[a-z]/i.test(text), 'no "Laura Sanchez" or email anywhere in the data');
});

test('every piece of evidence points to a transcript turn or to a source that exists', () => {
  for (const r of R) {
    if (r.origin === 'standard') assert.equal(r.proposer, null, r.id);
    if (!r.proposer) assert.ok(r.notes && (r.origin === 'standard' || /Not recorded/.test(r.notes)), `${r.id}: no proposer needs a note`);
    else assert.ok(r.proposerEvidence, `${r.id}: proposer without evidence`);
    for (const e of evidenceOf(r)) {
      if (e.kind === 'transcript') {
        assert.ok(TX[e.session].turns.some((t) => t.t === seconds(e.at)), `${r.id}: no turn at ${e.session} ${e.at}`);
        if (e.quote) {
          const turn = TX[e.session].turns.find((t) => t.t === seconds(e.at));
          const words = e.quote.replace(/[’']/g, "'").split(/…|\.\s/)[0].trim().slice(0, 25).replace(/[’']/g, "'");
          assert.ok(turn.text.replace(/[’']/g, "'").includes(words), `${r.id}: quote not in turn ${e.at}: ${words}`);
        }
      } else {
        assert.ok(e.label && e.file, r.id);
        const path = e.file.startsWith('~/') ? `${homedir()}/${e.file.slice(2)}` : new URL(`../${e.file}`, import.meta.url);
        if (e.file.startsWith('~/') && !existsSync(`${homedir()}/layered-web-videos`)) continue; // records kept off this machine
        assert.ok(existsSync(path), `${r.id}: ${e.file} missing`);
        if (e.quote) assert.ok(readFileSync(path, 'utf8').includes(e.quote.replace(/’/g, "\\'").slice(0, 20)) || readFileSync(path, 'utf8').includes(e.quote.slice(0, 20)), `${r.id}: quote not in ${e.file}`);
      }
    }
  }
});

test('no seconder or supporter without evidence; "seconded" status needs a second', () => {
  for (const r of R) {
    for (const s of r.seconders) {
      assert.ok(s.evidence && (s.evidence.kind === 'transcript' ? s.evidence.at : s.evidence.file), `${r.id}: ${s.name}`);
      assert.ok(['second', 'support'].includes(s.kind));
      assert.notEqual(s.name, r.proposer, `${r.id}: proposer cannot second their own option`);
    }
    if (r.status === 'seconded') assert.ok(r.seconders.some((s) => s.kind === 'second'), r.id);
  }
  // Known case: the book club cadence was seconded by Joel Okomoli, not Daveed Benjamin (transcript over Deepi).
  const cadence = R.find((r) => r.id === 'listening-2026-11-23/decided/book-club-cadence-agenda');
  assert.deepEqual(cadence.seconders.map((s) => [s.name, s.kind]), [['Joel Okomoli', 'second']]);
  const club = R.find((r) => r.id === 'listening-2026-11-23/decided/book-club-front-matter');
  assert.equal(club.proposer, 'Salwa El Mais');
  assert.deepEqual(club.seconders.map((s) => s.name), ['Leandra Preston']);
});

test('ids are unique, and council screening moves a draft option on or off the ballot', () => {
  assert.equal(new Set(R.map((r) => r.id)).size, R.length);
  const r = R.find((x) => x.id === 'listening-2026-12-28/q3/yes');
  assert.equal(withScreening(r, 'pending').status, 'on_draft_ballot');
  assert.equal(withScreening(r, 'goes_to_ballot').status, 'on_ballot');
  assert.equal(withScreening(r, 'held_back').status, 'screened_out');
  const approved = R.find((x) => x.id === 'meta-governance-2026-11-16/q1/yes');
  assert.equal(withScreening(approved, 'held_back').status, 'approved');
});

test('every 23 Nov ballot option has its record with the published outcome (results published 30 Nov)', () => {
  for (const q of BALLOT_2026_11_23.questions) {
    const res = results23.questions.find((x) => x.key === q.key);
    for (const o of q.options.filter((x) => x.key !== 'abstain')) {
      const r = R.find((x) => x.id === `${BALLOT_2026_11_23.slug}/${q.key}/${o.key}`);
      assert.ok(r, `${q.key}/${o.key} missing`);
      assert.equal(r.optionLabel, o.label, r.id);
      assert.equal(r.questionN, q.n, r.id);
      assert.equal(r.status, publishedStatus(q, o, res), r.id);
      assert.equal(r.outcome.votes, res.options.find((x) => x.key === o.key).votes, r.id);
      assert.equal(r.outcome.ballots, res.ballots, r.id);
      assert.equal(r.outcome.abstain, res.abstain, r.id);
    }
  }
  assert.equal(outcomeText(R.find((r) => r.id === 'listening-2026-11-23/q1/c')), 'Approved · 4 of 6 votes');
});

test('public lists hide a session\'s draft ballot options while its draft is pending host approval', () => {
  const hidden = publicProvenance(R, (session) => session === 'listening-2026-11-30');
  assert.ok(!hidden.some((r) => r.session === 'listening-2026-11-30' && /^q\d+$/.test(r.question)));
  assert.ok(hidden.some((r) => r.id === 'listening-2026-11-30/decided/book-club-rights-chapter'));
  assert.ok(hidden.some((r) => r.id === 'listening-2026-11-30/agenda/rights-chapter'));
  assert.ok(hidden.some((r) => r.id === 'listening-2026-11-23/q2/yes'));
  const hidden07 = publicProvenance(R, (session) => session === 'listening-2026-12-07');
  assert.ok(!hidden07.some((r) => r.session === 'listening-2026-12-07' && /^q\d+$/.test(r.question)));
  assert.ok(hidden07.some((r) => r.id === 'listening-2026-12-07/decided/book-club-rights-charter'));
  assert.ok(hidden07.some((r) => r.id === 'listening-2026-12-07/raised/early-warning-case-study'));
  assert.equal(publicProvenance(R, () => false).length, R.length);
});

test('every 30 Nov ballot option has its record with the published outcome (results published 7 Dec)', () => {
  for (const q of BALLOT_2026_11_30.questions) {
    const res = results30.questions.find((x) => x.key === q.key);
    for (const o of q.options.filter((x) => x.key !== 'abstain')) {
      const r = R.find((x) => x.id === `${BALLOT_2026_11_30.slug}/${q.key}/${o.key}`);
      assert.ok(r, `${q.key}/${o.key} missing`);
      assert.equal(r.optionLabel, o.label, r.id);
      assert.equal(r.questionN, q.n, r.id);
      const expected = res.outcome.result === 'open_for_review' ? 'open_for_review' : publishedStatus(q, o, res);
      assert.equal(r.status, expected, r.id);
      assert.equal(r.outcome.votes, res.options.find((x) => x.key === o.key).votes, r.id);
      assert.equal(r.outcome.ballots, res.ballots, r.id);
      assert.equal(r.outcome.abstain, res.abstain, r.id);
      assert.equal(r.outcome.result, res.outcome.result, r.id);
    }
  }
  assert.equal(results30.voters, 25);
  assert.deepEqual(R.filter((r) => r.status === 'open_for_review').map((r) => r.id), ['listening-2026-11-30/q6/yes', 'listening-2026-11-30/q6/no']);
  assert.equal(outcomeText(R.find((r) => r.id === 'listening-2026-11-30/q6/yes')), 'Kept open for review · 10 of 25 votes');
});

test('every 7 Dec ballot option has its record with the published outcome (results published 14 Dec)', () => {
  for (const q of BALLOT_2026_12_07.questions) {
    const res = results07.questions.find((x) => x.key === q.key);
    for (const o of q.options.filter((x) => x.key !== 'abstain')) {
      const r = R.find((x) => x.id === `${BALLOT_2026_12_07.slug}/${q.key}/${o.key}`);
      assert.ok(r, `${q.key}/${o.key} missing`);
      assert.equal(r.optionLabel, o.label, r.id);
      if (!res) {
        // Held back at council screening: not voted on.
        assert.equal(r.status, 'screened_out', r.id);
        assert.equal(r.outcome, null, r.id);
        continue;
      }
      const result = q.kind === 'approval' ? res.outcome.options.find((x) => x.key === o.key).result : res.outcome.result;
      const expected = q.kind === 'approval' ? (result === 'passed' ? 'approved' : 'not_approved') : publishedStatus(q, o, res);
      assert.equal(r.status, expected, r.id);
      assert.equal(r.outcome.votes, res.options.find((x) => x.key === o.key).votes, r.id);
      assert.equal(r.outcome.ballots, res.ballots, r.id);
      assert.equal(r.outcome.abstain, res.abstain, r.id);
      assert.equal(r.outcome.result, result, r.id);
    }
  }
  assert.equal(results07.voters, 26);
  assert.deepEqual(R.filter((r) => r.status === 'screened_out').map((r) => r.id), ['a', 'b', 'c'].map((k) => `listening-2026-12-07/q3/${k}`));
  assert.equal(outcomeText(R.find((r) => r.id === 'listening-2026-12-07/q1/b')), 'Approved · 19 of 26 votes');
});

test('every 14 Dec ballot option has its record with the published outcome (results published 21 Dec)', () => {
  for (const q of BALLOT_2026_12_14.questions) {
    const res = results14.questions.find((x) => x.key === q.key);
    for (const o of q.options.filter((x) => x.key !== 'abstain')) {
      const r = R.find((x) => x.id === `${BALLOT_2026_12_14.slug}/${q.key}/${o.key}`);
      assert.ok(r, `${q.key}/${o.key} missing`);
      assert.equal(r.optionLabel, o.label, r.id);
      assert.equal(r.questionText, draft14.ballot.questions.find((d) => d.n === q.n).question, r.id);
      assert.equal(r.status, publishedStatus(q, o, res), r.id);
      assert.equal(r.outcome.votes, res.options.find((x) => x.key === o.key).votes, r.id);
      assert.equal(r.outcome.ballots, res.ballots, r.id);
      assert.equal(r.outcome.abstain, res.abstain, r.id);
      assert.equal(r.outcome.result, res.outcome.result, r.id);
    }
  }
  assert.equal(results14.voters, 25);
  // The one second in the room on a 14 Dec option: Lord M.E.G.A Zion's "Absolutely" to the host's "Anyone second that?" (01:06:51).
  assert.deepEqual(
    R.filter((r) => r.session === 'listening-2026-12-14' && /^q\d+$/.test(r.question)).flatMap((r) => r.seconders.filter((s) => s.kind === 'second').map((s) => [r.id, s.name])),
    [['listening-2026-12-14/q1/yes', 'Lord M.E.G.A Zion']],
  );
  assert.equal(R.find((r) => r.id === 'listening-2026-12-14/q1/yes').proposer, 'LaRahna Hughes');
  assert.equal(R.find((r) => r.id === 'listening-2026-12-14/q3/yes').proposer, 'Stefan Berres');
  assert.equal(outcomeText(R.find((r) => r.id === 'listening-2026-12-14/q1/yes')), 'Approved · 24 of 25 votes');
  const decided = R.find((r) => r.id === 'listening-2026-12-14/decided/next-week-review');
  assert.equal(decided.status, 'decided_in_meeting');
  assert.equal(decided.proposer, 'Phahsa');
  assert.deepEqual(decided.seconders.map((s) => [s.name, s.kind]), [['Daveed Benjamin', 'second']]);
  assert.equal(evidenceHref(decided.proposerEvidence), '/events/listening-2026-12-14#t-3739');
  assert.equal(evidenceLabel(decided.proposerEvidence), '14 Dec 01:02:19');
});

test('every 21 Dec ballot option has its record with the published outcome (results published 28 Dec, below quorum)', () => {
  for (const q of BALLOT_2026_12_21.questions) {
    const res = results21.questions.find((x) => x.key === q.key);
    assert.equal(res.outcome.result, 'below_quorum', q.key);
    for (const o of q.options.filter((x) => x.key !== 'abstain')) {
      const r = R.find((x) => x.id === `${BALLOT_2026_12_21.slug}/${q.key}/${o.key}`);
      assert.ok(r, `${q.key}/${o.key} missing`);
      assert.equal(r.optionLabel, o.label, r.id);
      assert.equal(r.questionText, draft21.ballot.questions.find((d) => d.n === q.n).question, r.id);
      assert.equal(r.status, 'below_quorum', r.id);
      assert.equal(r.outcome.votes, res.options.find((x) => x.key === o.key).votes, r.id);
      assert.equal(r.outcome.ballots, res.ballots, r.id);
      assert.equal(r.outcome.abstain, res.abstain, r.id);
      assert.equal(r.outcome.result, 'below_quorum', r.id);
    }
  }
  assert.equal(results21.voters, 17);
  assert.equal(results21.quorum.met, false);
  // Seconds: Stefan Berres in the room (01:26:44); Leandra Preston on the session page during the review (q2).
  assert.deepEqual(
    R.filter((r) => r.session === 'listening-2026-12-21' && /^q\d+$/.test(r.question)).flatMap((r) => r.seconders.filter((s) => s.kind === 'second').map((s) => [r.id, s.name])),
    [['listening-2026-12-21/q1/yes', 'Stefan Berres'], ['listening-2026-12-21/q2/yes', 'Leandra Preston']],
  );
  // The host's correction of 22 Dec: question 1 is Phahsa's proposal.
  assert.equal(R.find((r) => r.id === 'listening-2026-12-21/q1/yes').proposer, 'Phahsa');
  assert.equal(R.find((r) => r.id === 'listening-2026-12-21/q2/yes').proposer, 'Phahsa');
  assert.equal(outcomeText(R.find((r) => r.id === 'listening-2026-12-21/q1/yes')), 'Below quorum, carried on · 15 of 17 votes');
  const decided = R.find((r) => r.id === 'listening-2026-12-21/decided/book-club-next-week');
  assert.equal(decided.status, 'decided_in_meeting');
  assert.equal(evidenceHref(decided.proposerEvidence), '/events/listening-2026-12-21#t-1867');
});

test('every 28 Dec draft ballot option has a record on the draft ballot (pending host approval)', () => {
  for (const q of draft28.ballot.questions)
    q.options.forEach((label, i) => {
      const key = draftOptionKey(label, i);
      if (!key) return;
      const r = R.find((x) => x.id === `listening-2026-12-28/q${q.n}/${key}`);
      assert.ok(r, `q${q.n}/${key}`);
      assert.equal(r.status, 'on_draft_ballot', r.id);
      assert.equal(r.optionLabel, label);
      assert.equal(r.questionText, q.question, r.id);
      assert.equal(r.outcome, null, r.id);
    });
  // Questions 1 and 2 carry the 21 Dec questions on, word for word.
  assert.deepEqual(draft28.ballot.questions.slice(0, 2).map((q) => q.question), draft21.ballot.questions.map((q) => q.question));
  // The one second in this room: Rick Botelho on Benn Konsynski's roles taxonomy (01:03:25). The quorum question waits.
  assert.deepEqual(
    R.filter((r) => r.session === 'listening-2026-12-28' && /^q\d+$/.test(r.question)).flatMap((r) => r.seconders.filter((s) => s.kind === 'second' && s.evidence.session === 'listening-2026-12-28').map((s) => [r.id, s.name])),
    [['listening-2026-12-28/q3/yes', 'Rick Botelho']],
  );
  assert.equal(R.find((r) => r.id === 'listening-2026-12-28/q3/yes').proposer, 'Benn Konsynski');
  assert.equal(R.find((r) => r.id === 'listening-2026-12-28/q4/yes').proposer, 'Rick Botelho');
  assert.deepEqual(R.find((r) => r.id === 'listening-2026-12-28/q4/yes').seconders, []);
  const q4 = draft28.ballot.questions.find((q) => q.n === 4);
  assert.equal(q4.needsSecond, true);
  assert.equal(q4.proposer, 'Rick Botelho');
  assert.ok(!R.some((r) => r.session === 'listening-2026-12-28' && r.question === 'decided'), 'nothing was decided in the room');
  assert.equal(evidenceHref(R.find((r) => r.id === 'listening-2026-12-28/q3/yes').proposerEvidence), '/events/listening-2026-12-28#t-3776');
  const hidden = publicProvenance(R, (session) => session === 'listening-2026-12-28');
  assert.ok(!hidden.some((r) => r.session === 'listening-2026-12-28' && /^q\d+$/.test(r.question)));
  assert.ok(hidden.some((r) => r.id === 'listening-2026-12-28/raised/engagement-repository'));
});
