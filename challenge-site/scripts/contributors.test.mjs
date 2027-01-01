// Contributor pages (/p/<slug>): credits as printed, nothing private shown, and a page goes only to the person it is about.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  EMPTY_PROFILE, canopiNameMatches, cleanLinkUrl, countBackgrounds, creditParts, nameKey, ownPage, publicProfile, readProfile,
} from '../src/lib/contributors-core.ts';

const { people } = JSON.parse(readFileSync(new URL('../src/data/contributors.json', import.meta.url), 'utf8'));
const person = (slug) => people.find((p) => p.slug === slug);
const credit = (over) => ({ name: '', proposed_dps: [], sections: [], co_edited_dps: [], steering: false, ...over });

test('the list holds names and credits only, with one address each', () => {
  assert.equal(new Set(people.map((p) => p.slug)).size, people.length);
  assert.equal(new Set(people.map((p) => nameKey(p.name))).size, people.length);
  for (const p of people) {
    assert.deepEqual(Object.keys(p).sort(), ['credits', 'name', 'slug']);
    assert.match(p.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(p.credits.length, p.slug);
  }
  assert.doesNotMatch(JSON.stringify(people), /@|linkedin/i);
});

test('people who are not to be listed have no page', () => {
  for (const name of ['Vint Cerf', 'Kate Broughton', 'Vital Moors', 'Arthur Sidney', 'Astra', 'Deepi']) {
    assert.ok(!people.some((p) => nameKey(p.name).includes(nameKey(name))), name);
  }
});

test('a page goes to the account whose own credits are among the printed ones', () => {
  assert.equal(ownPage(people, [credit({ name: 'Mike McGuire', proposed_dps: [21] })])?.slug, 'mike-mcguire');
  assert.equal(ownPage(people, [credit({ name: "Reed O'Neal", co_edited_dps: [5] })])?.slug, 'reed-oneal');
  assert.equal(ownPage(people, [credit({ name: 'Alan Karp', sections: ['the Rights chapter'] })])?.slug, 'alan-karp');
  assert.equal(ownPage(people, [credit({ name: 'Michelle Thuo', steering: true })])?.slug, 'michelle-thuo');
});

test('a name alone, or a credit the book does not print for that person, is not enough', () => {
  assert.equal(ownPage(people, [credit({ name: 'Cindy Mason' })]), null);
  assert.equal(ownPage(people, [credit({ name: 'Cindy Mason', proposed_dps: [24] })]), null);
  assert.equal(ownPage(people, [credit({ name: 'Cindy Mason', co_edited_dps: [1] })]), null);
  assert.equal(ownPage(people, [credit({ name: 'Cindy Mason', steering: true })]), null);
  assert.equal(ownPage(people, []), null);
});

test('a Canopi handle is tied to a name only when its profile already shows that name', () => {
  assert.ok(canopiNameMatches('Aldo Velázquez', 'aldo velazquez'));
  assert.ok(!canopiNameMatches('Keisha Williams', 'LogicalFlo'));
  assert.ok(!canopiNameMatches('Gintama', null));
});

test('a background kept private is not in what the page gets, and is still counted', () => {
  const p = { ...EMPTY_PROFILE, background: ['university', 'arts'] };
  assert.deepEqual(publicProfile(p).background, []);
  assert.deepEqual(publicProfile({ ...p, backgroundPublic: true }).background, ['university', 'arts']);
  const c = countBackgrounds([p, EMPTY_PROFILE, { ...p, background: ['arts'] }]);
  assert.equal(c.answered, 2);
  assert.equal(c.counts.arts, 2);
});

test('the form is cleaned, and unsafe links and email addresses are refused', () => {
  const good = readProfile({ headline: ' Hi\n there ', links: [{ label: 'Site', url: 'example.org/me' }, { label: '', url: '' }], background: ['arts', 'arts', 'constructor', 'x'], backgroundPublic: 'yes' });
  assert.ok(good.ok);
  assert.equal(good.profile.headline, 'Hi there');
  assert.deepEqual(good.profile.links, [{ label: 'Site', url: 'https://example.org/me' }]);
  assert.deepEqual(good.profile.background, ['arts']);
  assert.equal(good.profile.backgroundPublic, false);
  for (const url of ['javascript:alert(1)', 'data:text/html,x', 'https://a:b@example.org', 'http://127.0.0.1/', 'https://localhost']) {
    assert.equal(cleanLinkUrl(url), null, url);
    assert.equal(readProfile({ links: [{ url }] }).ok, false, url);
  }
  assert.equal(readProfile({ bio: 'write to me@example.org' }).ok, false);
});

test('chapter names in a credit become links', () => {
  assert.deepEqual(creditParts('Co-editor of DP4, DP17').filter((p) => p.href).map((p) => p.href), ['/dp/dp4', '/dp/dp17']);
  assert.equal(creditParts(person('alan-karp').credits[0]).map((p) => p.text).join(''), person('alan-karp').credits[0]);
});
