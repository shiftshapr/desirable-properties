/**
 * Newcomer navigation (Daveed, 19 Dec 2026): five header places with hub pages, a grouped footer, and the
 * "This week" status. Run: npm run test:site-nav
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const { buildSiteNavLinks } = await import('../src/lib/siteNav.ts');
const { FOOTER_COLUMNS } = await import('../src/lib/footer-links.ts');
const { HUBS, HUB_ORDER } = await import('../src/lib/hubs.ts');
const { thisWeekFrom, timeLeft } = await import('../src/lib/this-week.ts');

// Every page the old header (Version 1.0, About, Events, Workgroups, Discuss & Patch, Badges, On-Chain, Deepi) or the
// old footer linked to. Each must still be reachable from the header menus, a hub page or the footer.
const OLD_LINKS = [
  '/start-here', '/v1', '/improve', '/steering', '/council', '/press', '/about', '/challenge', '/process',
  '/style-guide', '/format-guide', '/kickoff', '/faq', '/participate', '/events', '/calendar', '/pads',
  '/pads/ballot-options', '/roundups', '/people', '/v1-readiness', '/workgroups#workgroups', '/workgroups/signups',
  '/contribution-activity', '/badges', '/onchain', '/agent', '/acknowledgements/request', '/privacy', '/terms',
  '/ballots', '/rules', '/text-alerts', '/support',
];

function reachable() {
  const nav = buildSiteNavLinks({ currentSessionHref: '/events/x' });
  const hrefs = new Set();
  for (const l of nav) {
    hrefs.add(l.href);
    for (const c of l.children ?? []) hrefs.add(c.href);
  }
  for (const key of HUB_ORDER) for (const o of HUBS[key].options) hrefs.add(o.href);
  for (const col of FOOTER_COLUMNS) for (const l of col.links) hrefs.add(l.href);
  return hrefs;
}

test('the header has five places, Start here first and highlighted', () => {
  const nav = buildSiteNavLinks();
  assert.deepEqual(nav.map((l) => l.label), ['Start here', 'This week', 'The book', 'Community', 'About']);
  assert.equal(nav[0].highlight, true);
  for (const l of nav) assert.ok((l.children ?? []).length <= 6, `${l.label} menu is short`);
});

test('no page the old header or footer linked to went missing', () => {
  const hrefs = reachable();
  const missing = OLD_LINKS.filter((h) => !hrefs.has(h) && !(h === '/roundups' && hrefs.has('/events')));
  assert.deepEqual(missing, []);
});

test('the footer has four labelled columns', () => {
  assert.deepEqual(FOOTER_COLUMNS.map((c) => c.title), ['Take part', 'Records and process', 'Learn', 'Help and settings']);
});

test('the landing pads flag adds Landing pads to the About menu, before See all', () => {
  const about = buildSiteNavLinks({ landingPads: true }).find((l) => l.label === 'About');
  assert.equal(about.children.at(-2).href, '/pad');
  assert.equal(about.children.at(-1).seeAll, true);
});

test('the This week badge rides on the This week link', () => {
  const week = buildSiteNavLinks({ thisWeek: { label: 'Vote open · 2 days', tone: 'vote' } }).find((l) => l.label === 'This week');
  assert.deepEqual(week.badge, { label: 'Vote open · 2 days', tone: 'vote' });
});

const SESSION = {
  title: 'DP Listening', meetingTitle: 'Bridges', date: '2026-12-21', dateLabel: '', startLabel: '',
  startsAt: '2026-12-21T18:00:00Z', href: '/events/listening-2026-12-21', chatHref: null, pageContents: null, lumaUrl: '',
  upcoming: true,
};
const occurrence = (history) => ({
  slug: 'listening-2026-12-21', title: 'x', meetingTitle: 'Bridges', date: '2026-12-21',
  heldFrom: '2026-12-21T18:00:00Z', heldTo: '2026-12-21T19:30:00Z', phaseHistory: history,
});
const BALLOT = { pagePath: SESSION.href, opensAt: '2026-12-24T04:00:00Z', closesAt: '2026-12-27T04:00:00Z' };

test('before the meeting: "Meets Mon 21 Dec"', () => {
  const s = thisWeekFrom(SESSION, undefined, new Date('2026-12-19T16:00:00Z'));
  assert.equal(s.tone, 'meeting');
  assert.equal(s.tag, 'Meets Mon 21 Dec');
  assert.equal(s.steps.find((x) => x.state === 'current').key, 'meeting');
});

test('during the meeting: live', () => {
  const s = thisWeekFrom(SESSION, undefined, new Date('2026-12-21T18:30:00Z'));
  assert.equal(s.tone, 'live');
});

test('review open, then screening, then vote, then results', () => {
  const ended = { ...SESSION, upcoming: false };
  const history = [
    { phase: 'Community verification open', by: 'Clock', at: '2026-12-22T04:00:00Z', scheduled: true },
    { phase: 'Council screening', by: 'Clock', at: '2026-12-23T04:00:00Z', scheduled: true },
    { phase: 'Voting open', by: 'Clock', at: '2026-12-24T04:00:00Z', scheduled: true },
  ];
  const r = { occurrence: occurrence(history), ballot: BALLOT };
  assert.equal(thisWeekFrom(ended, r, new Date('2026-12-22T10:00:00Z')).tag, 'Check the record');
  assert.equal(thisWeekFrom(ended, r, new Date('2026-12-23T10:00:00Z')).tone, 'screen');
  const vote = thisWeekFrom(ended, r, new Date('2026-12-25T04:00:00Z'));
  assert.equal(vote.tone, 'vote');
  assert.equal(vote.tag, 'Vote open · 2 days');
  assert.equal(vote.ctaHref, `${SESSION.href}#vote`);
  assert.equal(thisWeekFrom(ended, r, new Date('2026-12-27T05:00:00Z')).tone, 'results');
});

test('once the next Monday meeting starts, last week\'s results carry their dates, not "This week"', () => {
  const ended = { ...SESSION, upcoming: false };
  const r = { occurrence: occurrence([]), ballot: BALLOT };
  const before = thisWeekFrom(ended, r, new Date('2026-12-28T17:59:59Z'));
  assert.equal(before.eyebrow, 'This week · the vote has closed');
  assert.match(before.detail, /read out at the next Monday session/);
  const after = thisWeekFrom(ended, r, new Date('2026-12-28T18:00:00Z'));
  assert.equal(after.eyebrow, 'December 21–27 · the vote has closed');
  assert.doesNotMatch(after.detail, /next Monday/);
  assert.equal(after.tag, 'Results in');
  assert.equal(after.ctaHref, `${SESSION.href}#vote`);

  // A week that crosses the year, and one where the clocks change (14 Mar 2027): 10 AM Pacific both Mondays.
  const week = (date, startsAt, closesAt, now) =>
    thisWeekFrom({ ...ended, date, startsAt }, { ...r, ballot: { ...BALLOT, closesAt } }, new Date(now)).eyebrow;
  assert.equal(
    week('2026-12-28', '2026-12-28T18:00:00Z', '2027-01-04T04:00:00Z', '2027-01-04T18:00:00Z'),
    'December 28, 2026 – January 3, 2027 · the vote has closed',
  );
  const march = ['2027-03-08', '2027-03-08T18:00:00Z', '2027-03-15T03:00:00Z'];
  assert.equal(week(...march, '2027-03-15T16:59:59Z'), 'This week · the vote has closed');
  assert.equal(week(...march, '2027-03-15T17:00:00Z'), 'March 8–14 · the vote has closed');
});

test('timeLeft words', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  assert.equal(timeLeft('2026-12-22T00:00:00Z', now), '2 days');
  assert.equal(timeLeft('2026-12-20T05:00:00Z', now), '5 hours');
  assert.equal(timeLeft('2026-12-20T00:30:00Z', now), '30 minutes');
});

test('Follow Version 1.1: first in The book menu, freeze done after 14 Dec, final review current until publication', async () => {
  const { v11StepStates, V1_1_STEPS } = await import('../src/lib/v1-1-timeline.ts');
  const book = buildSiteNavLinks().find((l) => l.label === 'The book');
  assert.equal(book.children[0].href, '/v1-1');
  assert.deepEqual(v11StepStates(new Date('2026-12-10T00:00:00Z')), ['current', 'upcoming', 'upcoming', 'upcoming']);
  assert.deepEqual(v11StepStates(new Date('2026-12-19T00:00:00Z')), ['done', 'current', 'upcoming', 'upcoming']);
  const published = V1_1_STEPS.map((s) => (s.key === 'review' || s.key === 'publish' ? { ...s, doneAt: '2026-12-30T00:00:00Z' } : s));
  assert.deepEqual(v11StepStates(new Date('2026-12-31T00:00:00Z'), published), ['done', 'done', 'done', 'current']);
});

test('Version 1.1 launch pages stay out of production until their switch is on', async () => {
  const { showBuildersPage, showV11Landing, v11ChangesFor, V1_1_CHANGES } = await import('../src/lib/v1-1-launch.ts');
  const now = new Date('2026-12-30T00:00:00Z');
  const production = 'desirableproperties.org';
  const staging = 'staging.desirableproperties.org';

  assert.equal(showBuildersPage(production, false), false);
  assert.equal(showBuildersPage(null, false), false);
  assert.equal(showBuildersPage(staging, false), true);
  assert.equal(showBuildersPage(production, true), true);

  assert.equal(showV11Landing({ now, host: production, preview: 'landing', publishedAt: null }), false);
  assert.equal(showV11Landing({ now, host: staging, publishedAt: null }), false);
  assert.equal(showV11Landing({ now, host: staging, preview: 'landing', publishedAt: null }), true);
  assert.equal(showV11Landing({ now, host: production, publishedAt: '2026-12-29T00:00:00Z' }), true);
  assert.equal(showV11Landing({ now, host: production, publishedAt: '2026-12-31T00:00:00Z' }), false);

  const some = V1_1_CHANGES.map((c, i) => ({ ...c, confirmed: i === 0 }));
  assert.deepEqual(v11ChangesFor(false, some).map((c) => c.key), [some[0].key]);
  assert.equal(v11ChangesFor(true, some).length, some.length);
});

test('the builders page covers all 24 properties once, and its suggestions point at real ones', async () => {
  const { BUILDER_GROUPS, BUILDER_STARTS, MOST_RAISED, SUBMISSIONS_ON_FILE } = await import('../src/data/builders.ts');
  const { default: submissions } = await import('../src/data/allstructured.json', { with: { type: 'json' } });
  const dps = BUILDER_GROUPS.flatMap((g) => g.items.map((i) => i.dp)).sort((a, b) => a - b);
  assert.deepEqual(dps, Array.from({ length: 24 }, (_, i) => i + 1));
  for (const s of BUILDER_STARTS) for (const dp of s.dps) assert.ok(dps.includes(dp));

  assert.equal(submissions.submissions.length, SUBMISSIONS_ON_FILE);
  for (const { dp, count } of MOST_RAISED) {
    const n = submissions.submissions.filter((s) => s.directly_addressed_dps.some((d) => new RegExp(`\\bDP0*${dp}\\b`).test(JSON.stringify(d.dp ?? d.id ?? d)))).length;
    assert.equal(n, count, `DP${dp}`);
  }
});

test('beside an open Canopi sidebar, a narrow header shows the menu button instead of a cut-off menu', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../src/app/globals.css', import.meta.url), 'utf8');
  const nav = await readFile(new URL('../src/components/SiteHeaderNav.tsx', import.meta.url), 'utf8');
  assert.match(css, /canopi-embed-push-open\[data-canopi-embed-host="1"\] \.site-header \{\s*container: site-header \/ inline-size;/);
  const rule = css.slice(css.indexOf('@container site-header'));
  assert.match(rule, /\.site-header-nav \{\s*display: none;/);
  for (const name of ['site-header-menu-button', 'site-header-menu-panel']) {
    assert.ok(rule.includes(`.${name} {`), name);
    assert.ok(nav.includes(`className="${name} `), name);
  }
});
