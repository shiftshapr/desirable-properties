import assert from 'node:assert/strict';
import test from 'node:test';
import { inlineNoteSource, plainSnippet } from '../src/lib/note-markdown.ts';

test('a quoted heading becomes bold inside the sentence', () => {
  assert.equal(
    inlineNoteSource('Render it as the subsection heading "### 3.12 Verification monoculture", place the body below.'),
    'Render it as the subsection heading "**3.12 Verification monoculture**", place the body below.',
  );
  assert.equal(inlineNoteSource('Use “## **6. Core**” here'), 'Use “**6. Core**” here');
});

test('bold stays as written, and other text is untouched', () => {
  const note = '"**3.12 Verification monoculture.**" is formatted as bold text. Issue #4 is separate.';
  assert.equal(inlineNoteSource(note), note);
});

test('a leading number or dash does not start a list', () => {
  assert.equal(inlineNoteSource('6. Security Core is fine'), '6\\. Security Core is fine');
  assert.equal(inlineNoteSource('- keep this'), '\\- keep this');
});

test('a one-line snippet carries no markup', () => {
  assert.equal(plainSnippet('**2.3 Monoculture.** One *single* check.\n\n### Next', 80), '2.3 Monoculture. One single check. Next');
  assert.equal(plainSnippet('3 * 4 * 5', 80), '3 * 4 * 5');
  assert.equal(plainSnippet('abcdef', 4), 'abc…');
});

test('a snippet shows no markup from headings that were joined into one line', () => {
  const joined = '## **4\\. A New Right, Proposed for Version 1.2** ### **4.1 Why It Is Proposed** The ten rights above';
  assert.equal(plainSnippet(joined, 200), '4. A New Right, Proposed for Version 1.2 4.1 Why It Is Proposed The ten rights above');
});
