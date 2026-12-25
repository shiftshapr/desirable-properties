// Projects registered on /builders: what the form accepts, and what never reaches the page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cleanProjectUrl, dpName, linkLabel, PROJECT_LIMITS, readProjectRegistration } from '../src/lib/builder-projects.ts';

const good = { name: ' Tide  Watch ', summary: 'Flood alerts that carry their proof.', dps: [14, '2', 14, 99], repoUrl: 'github.com/me/tide', contact: 'me@example.org' };
const read = (over = {}) => readProjectRegistration({ ...good, ...over });

test('a registration is cleaned: spaces folded, properties real, unique and in order, links made https', () => {
  const r = read();
  assert.ok(r.ok);
  assert.deepEqual(r.value, {
    name: 'Tide Watch',
    summary: good.summary,
    dps: [2, 14],
    builder: '',
    repoUrl: 'https://github.com/me/tide',
    linkUrl: '',
    contact: 'me@example.org',
  });
  assert.equal(r.bot, false);
  assert.equal(read({ website: 'x' }).bot, true);
});

test('it needs a name, a description, a property and at least one link', () => {
  assert.equal(read({ name: '' }).error, 'no_name');
  assert.equal(read({ summary: ' ' }).error, 'no_summary');
  assert.equal(read({ dps: [] }).error, 'no_dps');
  assert.equal(read({ dps: [0, 25, 'x'] }).error, 'no_dps');
  assert.equal(read({ repoUrl: '' }).error, 'no_link');
  assert.equal(read({ repoUrl: '', linkUrl: 'https://example.org/demo' }).ok, true);
  assert.equal(readProjectRegistration(null).ok, false);
});

test('unsafe or private links are refused', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.org', 'https://user:pw@example.org', 'http://localhost/x', 'http://127.0.0.1/', 'https://10.0.0.1/', 'https://box.internal/', 'https://example.org:8080/', 'not a link', 'nodots']) {
    assert.equal(cleanProjectUrl(url), null, url);
    assert.equal(read({ repoUrl: url }).error, 'bad_repo', url);
  }
  assert.equal(cleanProjectUrl('http://example.org/a'), 'https://example.org/a');
  assert.equal(linkLabel('https://www.example.org/a/'), 'example.org/a');
});

test('an email address never lands in the parts we show, and long text is refused', () => {
  assert.equal(read({ summary: 'Write to me@example.org' }).error, 'email_in_text');
  assert.equal(read({ builder: 'me@example.org' }).error, 'email_in_text');
  assert.equal(read({ contact: 'nope' }).error, 'bad_contact');
  assert.equal(read({ summary: 'a'.repeat(PROJECT_LIMITS.summary + 1) }).error, 'too_long');
  const page = readFileSync(new URL('../src/app/builders/page.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /\.contact\b/);
  const store = readFileSync(new URL('../src/lib/builder-projects.server.ts', import.meta.url), 'utf8');
  assert.match(store, /SELECT id, name, summary, dps, builder, repo_url, link_url FROM dp_builder_project\s+WHERE status = 'approved'/);
});

test('all 24 properties can be picked', () => {
  const r = read({ dps: Array.from({ length: 24 }, (_, i) => 24 - i) });
  assert.equal(r.value.dps.length, 24);
  for (const dp of r.value.dps) assert.ok(dpName(dp));
});
