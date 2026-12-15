// Proposer pads: the proxy forwards only the pad's own actions, diffs, the review list, groups and chapter links.
// Run: node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --test scripts/proposer-pad.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cardDiff,
  changeKind,
  chapterHref,
  groupCards,
  isPadSlug,
  proposerPadApiPath,
  redraftPending,
  reviewSummary,
  suggestionSource,
  questionSourceLine,
  answerBody,
  isClaimantOnly,
  claimPostTarget,
} from '../src/lib/pads/proposer-pad-core.ts';

const NOTE = '0f0e0d0c-0b0a-4909-8807-060504030201';

test('the proxy forwards only the pad actions', () => {
  assert.equal(proposerPadApiPath('witmore-dp22', [], 'GET'), '/api/proposer-pads/witmore-dp22/');
  assert.equal(proposerPadApiPath('witmore-dp22', ['file'], 'POST'), '/api/proposer-pads/witmore-dp22/file/');
  assert.equal(proposerPadApiPath('witmore-dp22', ['questions', '2', 'answer'], 'POST'), '/api/proposer-pads/witmore-dp22/questions/2/answer/');
  assert.equal(proposerPadApiPath('witmore-dp22', ['cards', '03', 'decide'], 'POST'), '/api/proposer-pads/witmore-dp22/cards/3/decide/');
  assert.equal(proposerPadApiPath('witmore-dp22', ['cards', '1', 'questions', NOTE, 'share'], 'POST'), `/api/proposer-pads/witmore-dp22/cards/1/questions/${NOTE}/share/`);
  assert.equal(proposerPadApiPath('witmore-dp22', ['cards', '2', 'redraft'], 'POST'), '/api/proposer-pads/witmore-dp22/cards/2/redraft/');
  assert.equal(proposerPadApiPath('witmore-dp22', ['cards', '2', 'suggestions'], 'POST'), '/api/proposer-pads/witmore-dp22/cards/2/suggestions/');
  assert.equal(proposerPadApiPath('witmore-dp22', ['cards', '2', 'suggestions', NOTE, 'use'], 'POST'), `/api/proposer-pads/witmore-dp22/cards/2/suggestions/${NOTE}/use/`);
  assert.equal(proposerPadApiPath('witmore-dp22', ['cards', '2', 'suggestions', NOTE, 'restore'], 'POST'), `/api/proposer-pads/witmore-dp22/cards/2/suggestions/${NOTE}/restore/`);
  assert.equal(proposerPadApiPath('witmore-dp22', ['cards', '2', 'suggestions', NOTE, 'delete'], 'POST'), null);
  assert.equal(proposerPadApiPath('witmore-dp22', ['cards', '2', 'suggestions', NOTE, 'use'], 'GET'), null);
  for (const [slug, parts, m] of [
    ['witmore-dp22', ['config'], 'POST'],
    ['witmore-dp22', ['config'], 'GET'],
    ['witmore-dp22', ['file'], 'GET'],
    ['witmore-dp22', ['cards', '1', 'delete'], 'POST'],
    ['witmore-dp22', ['cards', '..', 'decide'], 'POST'],
    ['witmore-dp22', ['cards', '1', 'questions', '../../x', 'share'], 'POST'],
    ['../admin', [], 'GET'],
    ['Witmore', [], 'GET'],
  ]) assert.equal(proposerPadApiPath(slug, parts, m), null, `${slug} ${parts.join('/')} ${m}`);
  assert.equal(isPadSlug('jones-consented-memory'), true);
  assert.equal(isPadSlug('a'), false);
});

test('diffs, kinds and chapter links', () => {
  const ops = cardDiff({ patchMode: 'replace', originalText: 'Zones MUST publish rules.', proposedText: 'Zones MUST publish their rules.' });
  assert.ok(ops.some((o) => o.type === 'ins' && o.text.includes('their')));
  assert.deepEqual(cardDiff({ patchMode: 'insert_after', originalText: 'A.', proposedText: 'B.' }), [{ type: 'ins', text: 'B.' }]);
  assert.equal(changeKind({ patchMode: 'insert' }), 'Adds new text above the passage');
  assert.equal(changeKind({ patchMode: 'insert_after' }), 'Adds new text below the passage');
  assert.equal(chapterHref('DP22'), 'https://book.desirableproperties.org/viewer/dp22');
  assert.equal(chapterHref('DP4'), 'https://book.desirableproperties.org/viewer/dp4');
});

test('review list and groups', () => {
  const card = (n, status, group, notes = []) => ({ n, status, group, notes });
  const cards = [
    card(1, 'approved', 'A'),
    card(2, 'open', 'A', [{ id: 'q', kind: 'question', role: 'Proposer', parentId: null }]),
    card(3, 'declined', null, [{ id: 'q2', kind: 'question', role: 'Proposer', parentId: null }, { id: 'r', kind: 'reply', role: 'Preparer', parentId: 'q2' }]),
    card(4, 'filed', 'B'),
  ];
  const s = reviewSummary({ cards, questions: [{ status: 'open' }, { status: 'settled' }] });
  assert.deepEqual([s.approved, s.open, s.declined, s.filed], [[1], [2], [3], [4]]);
  assert.equal(s.openQuestions, 1);
  assert.equal(s.waitingCardQuestions, 1);
  assert.deepEqual(groupCards(cards).map((g) => [g.label, g.cards.map((c) => c.n)]), [['A', [1, 2]], [null, [3]], ['B', [4]]]);
});

test('passage links open the chapter at the passage', async () => {
  const { passageHref } = await import('../src/lib/pads/proposer-pad-core.ts');
  assert.equal(passageHref('dp22', 'enforcement is claimed but not present'),
    'https://book.desirableproperties.org/viewer/dp22#:~:text=enforcement%20is%20claimed%20but%20not%20present');
  const long = 'A memory object carries a persistent identifier, a content reference, and the surrounding context (DP1, DP5, DP15).';
  assert.equal(passageHref('dp22', long),
    'https://book.desirableproperties.org/viewer/dp22#:~:text=A%20memory%20object%20carries%20a,surrounding%20context%20(DP1%2C%20DP5%2C%20DP15).');
  assert.equal(passageHref('dp13', '**Bold** and `code` with [a link](https://x.y)'),
    'https://book.desirableproperties.org/viewer/dp13#:~:text=Bold%20and%20code%20with%20a%20link');
  assert.equal(passageHref('dp99', 'x'), 'https://book.desirableproperties.org');
  assert.equal(passageHref('dp4', ''), 'https://book.desirableproperties.org/viewer/dp4');
});

test('suggestions: pending while being written, and where each came from', () => {
  const card = (status) => ({ suggestion: status ? { status } : null });
  assert.equal(redraftPending({ cards: [card('ready'), card(null)] }), false);
  assert.equal(redraftPending({ cards: [card('ready'), card('queued')] }), true);
  assert.equal(suggestionSource({ trigger: 'answer', questionN: 2, byRole: 'assistant', byName: null }), 'Suggested from your answer to question 2');
  assert.equal(suggestionSource({ trigger: 'preparer', questionN: null, byRole: 'preparer', byName: 'Daveed' }), 'Suggested by Daveed');
  assert.equal(suggestionSource({ trigger: 'redraft', questionN: null, byRole: 'assistant', byName: null }), 'Suggested from your answers and the discussion');
});

test('yes / no answers, approving a draft pad, releasing a held redraft, and the question source line', () => {
  assert.equal(proposerPadApiPath('witmore-dp22', ['approve'], 'POST'), '/api/proposer-pads/witmore-dp22/approve/');
  assert.equal(
    proposerPadApiPath('witmore-dp22', ['cards', '3', 'suggestions', NOTE, 'release'], 'POST'),
    `/api/proposer-pads/witmore-dp22/cards/3/suggestions/${NOTE}/release/`,
  );
  assert.equal(proposerPadApiPath('witmore-dp22', ['approve'], 'GET'), null);
  assert.deepEqual(answerBody('yes', ''), { choice: 'yes' });
  assert.deepEqual(answerBody('no', '  I meant only online records. '), { choice: 'no', answer: 'I meant only online records.' });
  assert.deepEqual(answerBody(null, 'Words.'), { answer: 'Words.' });
  assert.equal(questionSourceLine({ quote: 'who mints the identifier' }, true), 'From your text: \u201cwho mints the identifier\u201d');
  assert.equal(questionSourceLine({ cards: [1, 2] }, false), 'About how proposals 1, 2 narrow the proposal');
  assert.equal(questionSourceLine(null, true), null);
});

test('a Substack author claims a pad with a code (Canopi spec F)', () => {
  assert.equal(proposerPadApiPath('sub-pad', ['claim'], 'POST'), '/api/proposer-pads/sub-pad/claim/');
  assert.equal(proposerPadApiPath('sub-pad', ['claims', NOTE.toUpperCase(), 'verify'], 'POST'), `/api/proposer-pads/sub-pad/claims/${NOTE}/verify/`);
  assert.equal(proposerPadApiPath('sub-pad', ['claims', NOTE, 'reject'], 'POST'), `/api/proposer-pads/sub-pad/claims/${NOTE}/reject/`);
  assert.equal(proposerPadApiPath('sub-pad', ['claims', 'x', 'verify'], 'POST'), null);
  assert.equal(proposerPadApiPath('sub-pad', ['claims', NOTE, 'delete'], 'POST'), null);
  assert.equal(proposerPadApiPath('sub-pad', ['claim'], 'GET'), null);
  assert.equal(isClaimantOnly(['claimant']), true);
  assert.equal(isClaimantOnly(['claimant', 'preparer']), false);
  assert.equal(isClaimantOnly(['proposer']), false);
  const c = { open: true, claimed: false, handle: 'pat', postUrl: 'https://p.test/p/x', commentUrl: null, days: 14 };
  assert.equal(claimPostTarget(c), 'https://p.test/p/x');
  assert.equal(claimPostTarget({ ...c, commentUrl: 'https://p.test/p/x/comment/1' }), 'https://p.test/p/x/comment/1');
});

test('signed-out pad text works for Substack authors we never emailed (Tim Giardino, 9 Dec 2026)', async () => {
  const { SIGN_IN_COPY, SIGN_IN_AGAIN_COPY } = await import('../src/lib/pads/proposer-pad-core.ts');
  const all = Object.values(SIGN_IN_COPY).join(' ') + ' ' + SIGN_IN_AGAIN_COPY;
  assert.doesNotMatch(all, /email address we wrote to/i);
  assert.match(SIGN_IN_COPY.intro, /one-time code/);
  assert.match(SIGN_IN_COPY.substack, /Substack/);
  assert.match(SIGN_IN_COPY.substack, /any address/);
  assert.match(SIGN_IN_COPY.substack, /claim code/);
  assert.match(SIGN_IN_COPY.emailed, /emailed you/);
});

test('a signed-out reader is a read-only visitor, not a claimant (owner, 12 Dec 2026)', async () => {
  const { isVisitor } = await import('../src/lib/pads/proposer-pad-core.ts');
  assert.equal(isVisitor(['public']), true);
  assert.equal(isVisitor(['claimant']), false);
  assert.equal(isVisitor(['public', 'preparer']), false);
  assert.equal(isVisitor([]), false);
});
