// Personal share links and the credit for them (Canopi's pattern): the link names its sender, the last sender wins, and
// someone who is already in the ecosystem is not referred again. Run: npm run test:attribution
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { canopiSignupFields, decodeArrival, encodeArrival, mergeArrival, touchFromParams, withoutReferrer } from '../src/lib/attribution/attribution-core.ts';
import { personalText, personalUrl } from '../src/lib/attribution/personal-link.ts';
import { inviteUrl } from '../src/lib/pads/pad-invite-core.ts';

const ANN = '3275bc04-4415-467d-9b6a-f9ef7dfffcb8';
const BEN = '684cb24a-9ad3-50df-9f24-567b4236b10e';
const TOKEN = `${'a'.repeat(60)}.${'b'.repeat(43)}`;
const SITE = 'https://desirableproperties.org';
const NOW = new Date('2027-01-01T18:00:00Z');
const arrive = (prev, url) => {
  const touch = touchFromParams(new URL(url).searchParams);
  return touch ? mergeArrival(prev, touch, NOW) : prev;
};

test('a personal link carries the sender, beside a message tag, and only on our own pages', () => {
  assert.equal(personalUrl(`${SITE}/start-here`, ANN), `${SITE}/start-here?ref=${ANN}`);
  assert.equal(personalUrl(`${SITE}/v1?ref=inv-x#top`, ANN), `${SITE}/v1?ref=inv-x&canopi_ref=${ANN}#top`);
  assert.equal(personalUrl('https://luma.com/abc', ANN), 'https://luma.com/abc');
  assert.equal(personalUrl('https://evildesirableproperties.org/', ANN), 'https://evildesirableproperties.org/');
  assert.equal(personalUrl(`${SITE}/v1`, null), `${SITE}/v1`);
  assert.equal(personalUrl(`${SITE}/v1`, 'ann@example.org'), `${SITE}/v1`);
  assert.equal(personalText(`Read it: ${SITE}/v1. Thanks`, ANN), `Read it: ${SITE}/v1?ref=${ANN}. Thanks`);
  assert.equal(personalText(`Read it: ${SITE}/v1`, null), `Read it: ${SITE}/v1`);
});

test('every kind of link we hand out arrives as its sender', () => {
  for (const url of [personalUrl(`${SITE}/start-here`, ANN), personalUrl(`${SITE}/v1?ref=em-1122-closes`, ANN), inviteUrl(SITE, '/roundups/2027-01-04#vote', 'whatsapp', ANN)]) {
    const a = decodeArrival(encodeArrival(arrive(null, url)));
    assert.equal(a.rr, ANN, url);
  }
  assert.equal(arrive(null, inviteUrl(SITE, '/x', 'whatsapp', ANN)).ft, 'inv-whatsapp', 'the channel is still counted');
});

test('the last link that names a person wins; a link that names nobody never drops them', () => {
  let a = arrive(null, `${SITE}/?ref_token=${TOKEN}`);
  a = arrive(a, `${SITE}/?ref=${ANN}`);
  assert.equal(a.rt, null, "an older sender's token would win at Canopi");
  a = arrive(a, `${SITE}/?ref=em-1122-closes`);
  a = arrive(a, `${SITE}/?referralCode=ref_dp_book_7f3e`);
  a = arrive(a, `${SITE}/`);
  assert.equal(a.rr, ANN);
  assert.equal(arrive(a, `${SITE}/?ref=${BEN}`).rr, BEN);
});

test('Canopi is told which community to credit, only when a person sent them', () => {
  assert.deepEqual(canopiSignupFields(arrive(null, `${SITE}/?ref=${ANN}`), 'embed', 'community'), {
    canopiId: 'embed', ref: ANN, referral: { place: 'community', community: 'community' },
  });
  assert.deepEqual(canopiSignupFields(arrive(null, `${SITE}/?ref=em-1122-closes`), 'embed', 'community'), { canopiId: 'embed' });
});

test('one referral per person across the ecosystem: an existing Gov Hub account carries no referrer to Canopi', () => {
  const a = arrive(null, `${SITE}/?ref=em-1122-closes&canopi_ref=${ANN}&ref_token=${TOKEN}&referralCode=ref_dp_book_7f3e`);
  assert.deepEqual(canopiSignupFields(withoutReferrer(a), 'embed', 'community'), { canopiId: 'embed', referralCode: 'ref_dp_book_7f3e' });
  assert.equal(withoutReferrer(null), null);
  const route = readFileSync(new URL('../src/app/api/auth/web3auth/route.ts', import.meta.url), 'utf8');
  assert.match(route, /ghData\.isNewAccount === false \? withoutReferrer\(arrival\) : arrival/);
});
