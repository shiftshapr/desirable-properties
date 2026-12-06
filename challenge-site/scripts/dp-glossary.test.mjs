// Glossary tab: the chapter's Glossary section and glossary_term proposals.
// Run: node --experimental-strip-types --test scripts/dp-glossary.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  GLOSSARY_HEADING,
  glossaryAction,
  glossaryPassage,
  glossaryPassageError,
  glossaryTermOf,
  glossaryTermsFromPassages,
  parseTerm,
} from '../src/lib/dp-glossary.ts';

const AGENT = '**Agent**: Software that acts for a person.';

test('reads the Glossary section from chapter passages and stops at the next section', () => {
  const passages = [
    '# DP1 – Test', 'Agents act.', '## Glossary', AGENT,
    '**Steward**: Someone who keeps a layer in good order. *See also:* Agent.',
    'Not a term.', '## References', '**Ref**: not a term here.',
  ];
  const terms = glossaryTermsFromPassages(passages);
  assert.deepEqual(terms.map((t) => t.term), ['Agent', 'Steward']);
  assert.equal(terms[1].definition, 'Someone who keeps a layer in good order. *See also:* Agent.');
  assert.deepEqual(glossaryTermsFromPassages(['# DP1', 'Body.']), []);
  assert.equal(glossaryTermsFromPassages(['## 9. Glossary', AGENT]).length, 1);
});

test('classifies proposals as add, edit or remove', () => {
  assert.equal(glossaryAction({ originalText: GLOSSARY_HEADING, proposedText: AGENT }), 'add');
  assert.equal(glossaryAction({ originalText: AGENT, proposedText: '**Agent**: New.' }), 'edit');
  assert.equal(glossaryAction({ originalText: AGENT, proposedText: '' }), 'remove');
  assert.equal(glossaryTermOf({ originalText: AGENT, proposedText: '' }), 'Agent');
});

test('builds and checks passages like Gov Hub', () => {
  assert.equal(glossaryPassage(' **Agent** ', ' Acts. '), '**Agent**: Acts.');
  assert.equal(glossaryPassageError(AGENT), null);
  assert.ok(glossaryPassageError('Agent: no bold'));
  assert.ok(glossaryPassageError('**Agent**: One.\n\nTwo.'));
  assert.equal(parseTerm('plain'), null);
});
