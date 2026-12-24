// Estate panel: next Meta-Layer Monday, featured-event carousel, and the "Follow us at" socials.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estateEvents, featuredEvents, nextMonday, pacificOffset, splitSubject } from '../src/lib/estate-events.ts';
import { readFileSync } from 'node:fs';
import { ESTATE_SOCIAL_ORDER, estateSocialsFor } from '../src/lib/estate-social.ts';
import { SOCIAL_ICON_PATHS } from '../src/lib/social-icons.ts';

const CANON = JSON.parse(readFileSync(new URL('../src/data/estate-socials.json', import.meta.url), 'utf8')).accounts;

const SAT = new Date('2026-12-19T16:00:00Z'); // Saturday 19 Dec 2026, 8 AM PT

const MONDAY_1214 = {
  date: '2026-12-14',
  title: 'Bridges',
  subtitle: 'Bridges: the (context) bridge.',
  startsAt: '2026-12-14T10:00:00-08:00',
  endsAt: '2026-12-14T11:30:00-08:00',
  lumaUrl: 'https://luma.com/pt5uhcqz',
  pageHref: '/events/listening-2026-12-14',
};
const PLAN = [
  { date: '2026-12-14', subject: 'Bridges: the (context) bridge', status: 'confirmed' },
  { date: '2026-12-21', subject: 'Retrospective on the experiment: did it work? Keep, change or stop', status: 'confirmed' },
  { date: '2026-12-28', subject: 'Year in retrospect', status: 'confirmed' },
  { date: '2027-01-25', subject: 'What an agent can never do', status: 'proposed' },
];

test('Pacific offset follows US daylight time', () => {
  assert.equal(pacificOffset('2026-12-21'), '-08:00');
  assert.equal(pacificOffset('2026-07-06'), '-07:00');
  assert.equal(pacificOffset('2027-03-08'), '-08:00'); // before the 2nd Sunday (14 Mar 2027)
  assert.equal(pacificOffset('2027-03-15'), '-07:00');
  assert.equal(pacificOffset('2026-11-02'), '-08:00'); // after the 1st Sunday (1 Nov 2026)
});

test('splits a plan subject at its first colon', () => {
  assert.deepEqual(splitSubject('Year in retrospect'), { title: 'Year in retrospect', subtitle: '' });
  assert.deepEqual(splitSubject('A: b: c'), { title: 'A', subtitle: 'B: c' });
});

test('next Monday: a confirmed plan subject when the last entry has passed', () => {
  const ev = nextMonday([MONDAY_1214], PLAN, SAT);
  assert.equal(ev.id, 'monday-2026-12-21');
  assert.equal(ev.title, 'Retrospective on the experiment');
  assert.equal(ev.startsAt, '2026-12-21T18:00:00.000Z');
  assert.equal(ev.endsAt, '2026-12-21T19:30:00.000Z');
  assert.equal(ev.url, '/calendar#planned-2026-12-21');
  assert.equal(ev.label, 'Meta-Layer Monday');
});

test('next Monday: its own entry (with Luma) wins over the plan', () => {
  const entry = { ...MONDAY_1214, date: '2026-12-21', title: 'Retro', startsAt: '2026-12-21T10:00:00-08:00', endsAt: '2026-12-21T11:30:00-08:00', lumaUrl: 'https://luma.com/abc' };
  const ev = nextMonday([MONDAY_1214, entry], PLAN, SAT);
  assert.equal(ev.title, 'Retro');
  assert.equal(ev.url, 'https://luma.com/abc');
  assert.equal(ev.cta, 'RSVP on Luma');
});

test('next Monday: stays on until it ends, then moves on; proposed subjects never show', () => {
  const during = new Date('2026-12-21T19:00:00Z');
  assert.equal(nextMonday([], PLAN, during).id, 'monday-2026-12-21');
  const after = new Date('2026-12-21T19:31:00Z');
  assert.equal(nextMonday([], PLAN, after).id, 'monday-2026-12-28');
  assert.equal(nextMonday([], PLAN, new Date('2027-01-20T00:00:00Z')), null);
});

const SUMMIT = {
  id: 'coordination-summit',
  label: 'Coordination Summit',
  title: 'Coordination Summit',
  startsAt: '2027-01-15T09:00:00-08:00',
  endsAt: '2027-01-15T17:00:00-08:00',
  url: 'https://luma.com/summit',
};

test('featured events: lead time, end, bad URLs and site limits', () => {
  assert.equal(featuredEvents([SUMMIT], SAT, 'themetalayer.org', 'gometa').length, 1);
  assert.equal(featuredEvents([{ ...SUMMIT, showDaysBefore: 7 }], SAT, null, null).length, 0);
  assert.equal(featuredEvents([SUMMIT], new Date('2027-01-16T02:00:00Z'), null, null).length, 0);
  assert.equal(featuredEvents([{ ...SUMMIT, url: 'javascript:alert(1)' }], SAT, null, null).length, 0);
  assert.equal(featuredEvents([{ ...SUMMIT, url: 'http://x.test' }], SAT, null, null).length, 0);
  const limited = { ...SUMMIT, sites: ['layers'] };
  assert.equal(featuredEvents([limited], SAT, 'themetalayer.org', 'gometa').length, 0);
  assert.equal(featuredEvents([limited], SAT, 'canopi.live', 'layers').length, 1);
  assert.equal(featuredEvents([{ ...SUMMIT, sites: ['themetalayer.org'] }], SAT, 'hub.themetalayer.org', 'gometa').length, 1);
});

test('carousel: Monday first, then featured events soonest first', () => {
  const later = { ...SUMMIT, id: 'later', title: 'Later', startsAt: '2027-02-01T09:00:00-08:00', endsAt: '2027-02-01T10:00:00-08:00' };
  const list = estateEvents({ mondays: [MONDAY_1214], plan: PLAN, featured: [later, SUMMIT], now: SAT, site: 'themetalayer.org', pub: 'gometa' });
  assert.deepEqual(list.map((e) => e.id), ['monday-2026-12-21', 'featured-coordination-summit', 'featured-later']);
  assert.equal(estateEvents({ mondays: [], plan: [], featured: [], now: SAT }).length, 0);
});

test('socials: every site shows the Meta-Layer brand accounts only, one per platform in engagement order', () => {
  for (const [pub, home, site] of [
    ['gometa', 'https://gometa.substack.com', 'themetalayer.org'],
    ['layers', 'https://bridgit.substack.com', 'www.theoverweb.org'],
    ['livethestory', 'https://livethestory.substack.com', 'daveedbenjamin.com'],
    ['dia', 'https://deintelligencia.substack.com', 'decentralizedintel.agency'],
  ]) {
    const s = estateSocialsFor({ accounts: CANON, pub, substackHome: home, site });
    assert.deepEqual(s.map((x) => x.key), ['substack', 'youtube', 'linkedin', 'x', 'instagram', 'tiktok'], pub);
    const by = Object.fromEntries(s.map((x) => [x.key, x.href]));
    assert.equal(by.substack, home);
    assert.equal(by.youtube, 'https://www.youtube.com/@meta-layer');
    assert.equal(by.linkedin, 'https://www.linkedin.com/company/the-meta-layer/');
    assert.equal(by.x, 'https://x.com/themetalayer');
    assert.equal(by.instagram, 'https://www.instagram.com/theoverweb/');
    assert.equal(by.tiktok, 'https://www.tiktok.com/@theoverweb');
    assert.ok(!s.some((x) => /daveedbenjamin|shiftshapr/.test(x.href)), 'no personal accounts');
  }
  const bad = estateSocialsFor({ accounts: [{ platform: 'x', handle: 'h', url: 'javascript:1', owner: 'meta-layer', kind: 'brand', status: 'active' }], pub: 'gometa' });
  assert.equal(bad.length, 0);
});

test('featured: an all-day tentative save-the-date lasts the whole day and shows from its lead time', () => {
  const featured = JSON.parse(readFileSync(new URL('../src/data/estate-events.json', import.meta.url), 'utf8')).events;
  const summit = featured.find((e) => e.id === 'coordination-summit-2027');
  assert.ok(summit, 'the Coordination Summit save-the-date is listed');
  const [ev] = featuredEvents([summit], SAT, 'themetalayer.org', 'gometa');
  assert.equal(ev.allDay, true);
  assert.equal(ev.tentative, true);
  assert.equal(ev.startsAt, '2027-03-18T07:00:00.000Z');
  assert.equal(ev.endsAt, '2027-03-19T07:00:00.000Z');
  assert.equal(featuredEvents([summit], new Date('2027-03-18T23:00:00Z'), null, null).length, 1);
  assert.equal(featuredEvents([summit], new Date('2027-03-19T07:01:00Z'), null, null).length, 0);
  const list = estateEvents({ mondays: [], plan: PLAN, featured, now: SAT, site: 'themetalayer.org', pub: 'gometa' });
  assert.deepEqual(list.map((e) => e.id), ['monday-2026-12-21', 'featured-coordination-summit-2027']);
});

test('footer follow row: same accounts and icons as the panel strip', () => {
  const panel = readFileSync(new URL('../public/estate/substack-panel.js', import.meta.url), 'utf8');
  const icons = JSON.parse(panel.match(/var ICONS = (\{.*?\});/)[1]);
  for (const key of ESTATE_SOCIAL_ORDER) assert.equal(SOCIAL_ICON_PATHS[key], icons[key], key);
  const row = estateSocialsFor({ accounts: CANON, pub: 'gometa', substackHome: 'https://gometa.substack.com', site: 'desirableproperties.org' });
  assert.deepEqual(row.map((s) => s.key), ['substack', 'youtube', 'linkedin', 'x', 'instagram', 'tiktok']);
  const strip = readFileSync(new URL('../src/components/EstateSocialStrip.tsx', import.meta.url), 'utf8');
  assert.match(strip, /estateSocialsFor\(/);
});
