// Estate panel: next Meta-Layer Monday, featured-event carousel, and the "Follow us at" socials.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estateEvents, featuredEvents, nextMonday, pacificOffset, splitSubject } from '../src/lib/estate-events.ts';
import { readFileSync } from 'node:fs';
import { ESTATE_SOCIAL_ORDER, estateSocialsFor, projectForSite } from '../src/lib/estate-social.ts';
import { SITE_PUBLICATIONS, SUBSTACK_PUBLICATIONS, publicationForSite } from '../src/lib/estate-substack.ts';
import { SOCIAL_ICON_PATHS } from '../src/lib/social-icons.ts';

const CANON = JSON.parse(readFileSync(new URL('../src/data/estate-socials.json', import.meta.url), 'utf8'));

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

const PUB_HOME = {
  gometa: 'https://gometa.substack.com',
  layers: 'https://bridgit.substack.com',
  livethestory: 'https://livethestory.substack.com',
  dia: 'https://deintelligencia.substack.com',
};
const socialsOf = (site) => {
  const project = projectForSite(CANON, site);
  assert.ok(project, `${site} has a project`);
  const s = estateSocialsFor({ canon: CANON, project });
  return { keys: s.map((x) => x.key), by: Object.fromEntries(s.map((x) => [x.key, x.href])) };
};
const SIX = ['substack', 'youtube', 'linkedin', 'x', 'instagram', 'tiktok'];
const META_LAYER = {
  youtube: 'https://www.youtube.com/@meta-layer',
  linkedin: 'https://www.linkedin.com/company/the-meta-layer/',
  x: 'https://x.com/themetalayer',
  instagram: 'https://www.instagram.com/theoverweb/',
  tiktok: 'https://www.tiktok.com/@theoverweb',
};

test('socials: a site without accounts of its own shows the Meta-Layer brand accounts, one per platform in engagement order', () => {
  for (const [site, pub] of [
    ['themetalayer.org', 'gometa'],
    ['academy.themetalayer.org', 'gometa'],
    ['interfacehub.net', 'gometa'],
    ['webfour.foundation', 'gometa'],
    ['metawebbook.com', 'gometa'],
    ['teilhardtest.com', 'gometa'],
    ['www.theoverweb.org', 'layers'],
    ['app.canopi.live', 'layers'],
    ['brc333.xyz', 'layers'],
    ['brc222.org', 'layers'],
    ['coordinationsummit.com', 'layers'],
    ['decentralizedintel.agency', 'dia'],
    ['breakthrough.travel', 'livethestory'],
  ]) {
    const s = socialsOf(site);
    assert.deepEqual(s.keys, SIX, site);
    assert.deepEqual(s.by, { substack: PUB_HOME[pub], ...META_LAYER }, site);
  }
  const bad = estateSocialsFor({
    canon: { accounts: [{ platform: 'x', handle: 'h', url: 'javascript:1', owner: 'meta-layer', kind: 'brand', status: 'active' }], shared: ['meta-layer'], projects: [] },
    project: null,
  });
  assert.equal(bad.length, 0);
});

test('socials: a site with its own accounts shows those first, and Meta-Layer accounts fill the gaps', () => {
  assert.deepEqual(socialsOf('www.bridgit.io').by, {
    substack: PUB_HOME.gometa, ...META_LAYER, x: 'https://x.com/bridgitdao', instagram: 'https://www.instagram.com/bridgitdao/',
  });
  // Metaweb Punks is moving to metawebpunks.com; both addresses show the band's accounts.
  for (const host of ['metawebpunks.com', 'metawebpunks.xyz']) {
    assert.deepEqual(socialsOf(host).by, { substack: PUB_HOME.layers, ...META_LAYER, x: 'https://x.com/metawebpunks' }, host);
  }
  const own = socialsOf('daveedbenjamin.com');
  assert.deepEqual(own.keys, [...SIX, 'facebook']);
  assert.equal(own.by.x, 'https://x.com/shiftshapr');
  assert.equal(own.by.linkedin, 'https://www.linkedin.com/in/daveedbenjamin');
  assert.equal(own.by.instagram, 'https://www.instagram.com/daveedbenjamin/');
  assert.equal(own.by.tiktok, META_LAYER.tiktok, 'an account marked dormant is left out');
  assert.equal(projectForSite(CANON, 'example.com'), null);
  assert.equal(projectForSite(CANON, 'notbridgit.io'), null);
  assert.equal(publicationForSite('metawebbook.com'), null, 'a site in the canon does not turn the panel on');
});

test('socials: Moltlayer shows only Moltlayer and Canopi accounts, never a shared one', () => {
  assert.deepEqual(socialsOf('moltlayer.io').by, { substack: PUB_HOME.layers });
  const project = projectForSite(CANON, 'staging.moltlayer.io');
  assert.deepEqual(project.owners, ['moltlayer', 'canopi']);
  const withOwn = {
    ...CANON,
    accounts: [
      ...CANON.accounts.map((a) => ({ ...a, status: 'active' })),
      { platform: 'x', handle: '@canopi', url: 'https://x.com/canopi-example', owner: 'canopi', kind: 'brand', status: 'active' },
      { platform: 'x', handle: '@molt', url: 'https://x.com/molt-example', owner: 'moltlayer', kind: 'brand', status: 'active' },
    ],
  };
  const row = estateSocialsFor({ canon: withOwn, project });
  assert.deepEqual(row.map((s) => [s.key, s.handle]), [['substack', ''], ['x', '@molt']]);
});

test('socials: the panel and the follow row link the same newsletter for a site', () => {
  for (const [site, pub] of SITE_PUBLICATIONS) {
    assert.equal(projectForSite(CANON, site)?.newsletter, SUBSTACK_PUBLICATIONS[pub].url, site);
  }
});

test('follow row script: same icons as the panel, reads the socials route', () => {
  const read = (f) => readFileSync(new URL(`../public/estate/${f}`, import.meta.url), 'utf8');
  const icons = (js) => JSON.parse(js.match(/var ICONS = (\{.*?\});/)[1]);
  const row = read('follow-row.js');
  const panel = icons(read('substack-panel.js'));
  assert.deepEqual(Object.keys(icons(row)), [...ESTATE_SOCIAL_ORDER]);
  for (const key of ESTATE_SOCIAL_ORDER) assert.equal(icons(row)[key], panel[key], key);
  assert.match(row, /\/api\/estate\/socials\?site=/);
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
  const row = estateSocialsFor({ canon: CANON, project: projectForSite(CANON, 'desirableproperties.org') });
  assert.deepEqual(row.map((s) => s.key), ['substack', 'youtube', 'linkedin', 'x', 'instagram', 'tiktok']);
  const strip = readFileSync(new URL('../src/components/EstateSocialStrip.tsx', import.meta.url), 'utf8');
  assert.match(strip, /estateSocialsFor\(/);
});
