/** What the on-chain and DP pages take from the submission files, and what the inscription preview shows. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { publicSubmissions, submitterCanopi } from '@/lib/onchain-submissions.server';
import { loadDpProvenance } from '@/lib/dpProvenance';
import { HIDDEN_ADDRESS, maskAddresses, splitAtAddresses } from '@/lib/inscription-preview-mask';

const ADDRESS = /[^\s"@]+@[^\s"@]+\.[a-z]{2,}/i;

test('a submission row carries only the fields the page shows', () => {
  const rows = publicSubmissions();
  assert.ok(rows.length > 40);
  for (const row of rows) {
    assert.deepEqual(Object.keys(row).sort(), ['author', 'canopi', 'dp_count', 'file_number', 'source_file', 'title']);
  }
  assert.ok(!ADDRESS.test(JSON.stringify(rows)));
});

test('DP provenance carries no address', () => {
  let read = 0;
  for (let n = 1; n <= 24; n += 1) {
    const data = loadDpProvenance(`DP${n}`);
    if (!data) continue;
    read += 1;
    assert.ok(!ADDRESS.test(JSON.stringify(data)), `DP${n}`);
  }
  assert.ok(read > 20);
});

test('an anonymous submission never gets a profile link', () => {
  const linked = publicSubmissions().filter((row) => row.canopi);
  assert.ok(linked.length > 0);
  for (const row of linked) assert.ok(!/^anon/i.test(row.author));
  assert.equal(submitterCanopi(linked[0].source_file, 'Anon'), null);
  assert.equal(submitterCanopi(null, 'Someone'), null);
  assert.equal(submitterCanopi('no-such-file.json', 'Someone'), null);
});

test('addresses in a preview are replaced and the rest of the text stays', () => {
  assert.equal(maskAddresses('From: Pat <pat@example.com>, 2025.'), `From: Pat <${HIDDEN_ADDRESS}>, 2025.`);
  assert.deepEqual(splitAtAddresses('pat@example.com wrote'), [null, ' wrote']);
  assert.equal(maskAddresses('no address @here'), 'no address @here');
});

test('the book reader files carry no address', () => {
  const dir = new URL('../../desirableproperties-book/assets/data/', import.meta.url);
  const files = readdirSync(dir).filter((name) => name.endsWith('.json'));
  assert.ok(files.length > 20);
  for (const name of files) {
    const text = readFileSync(new URL(name, dir), 'utf8');
    JSON.parse(text);
    assert.ok(!ADDRESS.test(text), name);
  }
});
