// Where a proposal's passage went after another accepted change reworded it (owner, 29 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { addsText, closestPassage, repeatsPassage, wordOverlap } from '../src/lib/v11-refit-core.ts';

test('word overlap counts repeats once per side and ignores curly apostrophes', () => {
  assert.equal(wordOverlap('a b c', 'a b c'), 1);
  assert.equal(wordOverlap('a a a', 'a b c'), 1 / 3);
  assert.equal(wordOverlap("a person's record", 'A person’s record.'), 1);
  assert.equal(wordOverlap('', 'a'), 0);
});

test('finds the reworded sentence inside its paragraph, and nothing when no passage is close', () => {
  const passages = [
    'Rights come first. They say what a space is for.',
    'Every community sets its own terms. No layer built over the Web can create a legal right, and none can remove one. Markers show how each is honored.',
  ];
  assert.equal(
    closestPassage('No layer built over the Web can make a legal right, and none can take one away.', passages),
    'No layer built over the Web can create a legal right, and none can remove one.',
  );
  assert.equal(closestPassage('Tokens are issued weekly by the treasury board.', passages), null);
});

test('a passage that starts with a heading is found with its heading', () => {
  const passages = [
    '### **1.3 Rights Beside Law**',
    'Rights in law stay in force.',
    '### **1.4 Why This Chapter Comes First**',
    'The Introduction explains why the properties begin with trust. That is where the *how* begins. Read this chapter as the answer to "what for?"',
    '## **2. Next**',
  ];
  const original =
    '1.4 Why This Chapter Comes First\n\nThe Introduction explains why the properties begin with trust. That is where the how begins. Read this chapter as the answer to "what for?"';
  assert.equal(closestPassage(original, passages), `${passages[2]}\n\n${passages[3]}`);
});

test('a proposal that adds text keeps its passage, and cannot repeat it', () => {
  assert.equal(addsText('insert_after'), 'below');
  assert.equal(addsText('insert'), 'above');
  assert.equal(addsText('replace'), null);
  const passage = 'Participants may edit or retract contributions.';
  assert.equal(repeatsPassage('insert_after', passage, `Participants may edit  or retract contributions.\n\nNew text.`), true);
  assert.equal(repeatsPassage('insert_after', passage, 'New text.'), false);
  assert.equal(repeatsPassage('replace', passage, `${passage} More.`), false);
  assert.equal(repeatsPassage('insert_after', '', 'New text.'), false);
});
