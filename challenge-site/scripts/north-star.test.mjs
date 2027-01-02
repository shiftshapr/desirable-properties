/** The North Star interest form's rules (/north-star). Run: npm run test:north-star */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const { cleanLink, INTEREST_LIMITS, readInterest } = await import('../src/lib/north-star.ts');

const GOOD = { name: ' Ada  L ', email: 'Ada@Example.org', group: 'Garden club', purpose: 'A charter.\r\n\r\n\r\nFor us.' };
const read = (extra) => readInterest({ ...GOOD, ...extra });

test('a good response is cleaned', () => {
  const r = read({ link: 'example.org/garden', workflows: ['edition', 'call', 'nope', 'call'], size: '20-100', timing: 'whenever' });
  assert.deepEqual(r, {
    ok: true,
    bot: false,
    value: {
      name: 'Ada L', email: 'ada@example.org', group: 'Garden club', link: 'https://example.org/garden',
      purpose: 'A charter.\n\nFor us.', workflows: ['call', 'edition'], size: '20-100', timing: '',
    },
  });
});

test('name, email, group and purpose are needed; the rest is optional', () => {
  assert.equal(read({ name: ' ' }).error, 'no_name');
  assert.equal(read({ email: 'nope' }).error, 'bad_email');
  assert.equal(read({ group: '' }).error, 'no_group');
  assert.equal(read({ purpose: '\n' }).error, 'no_purpose');
  assert.equal(read({ purpose: 'a'.repeat(INTEREST_LIMITS.purpose + 1) }).error, 'too_long');
  assert.equal(readInterest(null).ok, false);
  assert.equal(read({}).ok, true);
  assert.equal(read({ website: 'x' }).bot, true);
});

test('links that an admin should not click are refused', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,x', 'https://a:b@example.org', 'not a link', 'nodots']) {
    assert.equal(cleanLink(url), null, url);
    assert.equal(read({ link: url }).error, 'bad_link', url);
  }
});

test('responses are read only behind the admin check', () => {
  const route = readFileSync(new URL('../src/app/api/admin/north-star/route.ts', import.meta.url), 'utf8');
  assert.equal(route.match(/requireDpAdmin\(\)/g).length, 2);
  const open = readFileSync(new URL('../src/app/api/north-star/route.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(open, /listInterest|export async function GET/);
});
