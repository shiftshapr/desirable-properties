// Edition builds from the list (build.mjs): structure, names and the sha256 stop. No Chrome, no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { curlQuotes, groupHeadings, releaseDay, editionFileNames, fetchListedText, fetchWorkingText, planEdition, splitPassages } from './build.mjs';

const FIX = new URL('../fixtures/edition-pdfs/', import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', FIX)));
const sat = JSON.parse(fs.readFileSync(new URL('book/json/sources-sat.json', FIX)));

test('the plan follows the list: a new chapter is placed, a removed one is gone, nothing assumes 24 DPs', () => {
  const plan = planEdition(manifest, sat, '9.9');
  assert.deepEqual(plan.chapters.map((c) => c.railKey), ['rights', 'dp01', 'dp02']);
  assert.equal(plan.chapters[0].dp, null);
  assert.equal(plan.chapters[0].kicker, 'Rights');
  assert.equal(plan.intro.railKey, 'ml-draft-026');
  assert.deepEqual(plan.front.map((m) => m.railKey), ['acknowledgements']);
  assert.deepEqual(plan.back, []);
  assert.ok(!plan.rows.some((r) => r.railKey === 'dp24'));
});

test('file names come from the edition id and rail keys only', () => {
  const names = editionFileNames('9.9', ['rights', 'dp01']);
  assert.equal(names.book, 'book.pdf');
  assert.equal(names.bookDownloadName, 'desirable-properties-v9.9.pdf');
  assert.deepEqual(names.chapters, { rights: 'rights.pdf', dp01: 'dp01.pdf' });
  assert.equal(names.chapterDownloadNames.rights, 'rights-v9.9.pdf');
});

test('a source whose sha256 is not the list\'s stops the build', () => {
  const row = manifest.editions[0].rails.find((r) => r.railKey === 'dp01');
  const good = fs.readFileSync(new URL('texts/sub-dp01.txt', FIX));
  const bad = Buffer.concat([good, Buffer.from('\nchanged\n')]);
  const fetcher = (url) => (url.includes('chapter-passages') ? JSON.stringify({ submission_id: row.submissionId, passages: splitPassages(bad.toString()) }) : bad);
  assert.throws(() => fetchListedText(row, { hub: 'https://hub.test', editionId: '9.9', fetcher }), /STOP: dp01 .* has sha256 [0-9a-f]+, but the edition list says/);
  const ok = (url) => (url.includes('chapter-passages') ? JSON.stringify({ submission_id: row.submissionId, passages: splitPassages(good.toString()) }) : good);
  assert.equal(fetchListedText(row, { hub: 'https://hub.test', editionId: '9.9', fetcher: ok }).toString(), good.toString());
  const other = (url) => (url.includes('chapter-passages') ? JSON.stringify({ submission_id: 'someone-else', passages: [] }) : good);
  assert.throws(() => fetchListedText(row, { hub: 'https://hub.test', editionId: '9.9', fetcher: other }), /STOP: Gov Hub's 9.9 text of dp01 is submission someone-else/);
});

test('a review draft prints the working text and says so, never the listed revision', () => {
  const row = { ...manifest.editions[0].rails.find((r) => r.railKey === 'dp01') };
  const listed = row.sha256;
  const seen = [];
  const buf = fetchWorkingText(row, { hub: 'https://hub.test', fetcher: (url) => { seen.push(url); return JSON.stringify({ passages: ['# DP1', 'Unpublished words.'] }); } });
  assert.equal(buf.toString(), '# DP1\n\nUnpublished words.\n');
  assert.deepEqual(seen, [`https://hub.test/api/doc/draft/${row.mlNumber}/chapter-passages/`]);
  assert.notEqual(row.sha256, listed);
  assert.equal(row.revision, 'review draft');
  assert.throws(() => fetchWorkingText({ ...row }, { hub: 'https://hub.test', fetcher: () => '{"passages":[]}' }), /STOP: Gov Hub served no working text for dp01/);
});

test('the printed cover draws a valid ISBN barcode and refuses a wrong one', async () => {
  const { barcodeSvg } = await import('./isbn-barcode.mjs');
  const svg = barcodeSvg('978-3-16-148410-0');
  assert.match(svg, /ISBN 978-3-16-148410-0/);
  assert.throws(() => barcodeSvg('978-3-16-148410-1'), /STOP: .* is not a valid 13-digit ISBN/);
});

test('quotation marks are curled when the book is built, and code and addresses are left alone', () => {
  const q = (h) => curlQuotes(h);
  assert.equal(q('<p>He said &quot;yes&quot;, and it&#39;s the members&#39; choice.</p>'), '<p>He said “yes”, and it’s the members’ choice.</p>');
  assert.equal(q('<p>&quot;<strong>Trust</strong>&quot; (&quot;why&quot;) – &quot;say &#39;more&#39;&quot;</p>'), '<p>“<strong>Trust</strong>” (“why”) – “say ‘more’”</p>');
  assert.equal(q('<p>the <em>&quot;consent stack&quot;</em>&#39;s end</p><p>&quot;New</p>'), '<p>the <em>“consent stack”</em>’s end</p><p>“New</p>');
  assert.equal(q('<p><code>&quot;a&quot;: &#39;b&#39;</code>&quot; <a href="x?a=\'b\'">it&#39;s</a></p>'), '<p><code>&quot;a&quot;: &#39;b&#39;</code>” <a href="x?a=\'b\'">it’s</a></p>');
  assert.equal(q('<p>“Already” curly, it’s fine. In the &#39;90s.</p>'), '<p>“Already” curly, it’s fine. In the ’90s.</p>');
});

test('an edition released on the evening of December 31, Pacific Time, prints December 31', () => {
  assert.equal(releaseDay('2027-01-01T06:30:00Z'), 'December 31, 2026');
  assert.equal(releaseDay('2026-11-13T07:36:03Z'), 'November 13, 2026'); // Version 1.0 keeps the day it printed
});

test('two headings in a row stay together on a page', () => {
  assert.equal(groupHeadings('<h2 id="a">9. Tensions</h2>\n<h3>9.1 One</h3>\n<p>x</p><h2>10. Next</h2><p>y</p>'),
    '<div class="heads"><h2 id="a">9. Tensions</h2>\n<h3>9.1 One</h3></div>\n<p>x</p><h2>10. Next</h2><p>y</p>');
});
