// /calendar: items from the existing stores, windows placed by their hours, and transcript search privacy rules.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildCalendarItems,
  daySegment,
  itemsTouching,
  labelOnSegment,
  monthWeeks,
  pacificToIso,
  pointItemsOn,
  shiftMonth,
} from '../src/lib/calendar/calendar-core.ts';
import { queryTerms, scrubText, searchTranscripts, speakerList } from '../src/lib/calendar/transcript-search-core.ts';

process.env.TZ = 'America/Los_Angeles'; // day layout is in the reader's zone: pin one for the tests

const session = {
  slug: 'listening-2026-12-14',
  title: 'DP Listening Experiment 4/4',
  meetingTitle: 'Bridges',
  heldFrom: '2026-12-14T18:00:00Z',
  heldTo: '2026-12-14T19:30:00Z',
  subject: 'Bridges: the (context) bridge',
  lumaUrl: 'https://luma.com/x',
  pagePath: '/events/listening-2026-12-14',
  hasTranscript: true,
  videoUrl: null,
  review: { opensAt: '2026-12-15T04:00:00Z', closesAt: '2026-12-17T04:00:00Z' },
  screening: { opensAt: '2026-12-17T04:00:00Z', closesAt: '2026-12-18T04:00:00Z' },
  ballot: { slug: 'ballot-2026-12-14', opensAt: '2026-12-18T04:00:00Z', closesAt: '2026-12-21T04:00:00Z', published: false },
};
const base = { sessions: [session], bookClub: [], plan: [], deadlines: [], now: new Date('2026-12-16T00:00:00Z') };

test('a session gives its meeting, verification, screening and vote, end to end', () => {
  const items = buildCalendarItems(base);
  assert.deepEqual(items.map((i) => i.kind), ['session', 'review', 'screen', 'vote']);
  const [, review, screen, vote] = items;
  assert.equal(review.end, screen.start);
  assert.equal(screen.end, vote.start);
  assert.equal(review.status, 'Open');
  assert.equal(vote.status, 'Upcoming');
  assert.equal(items[0].summary, 'Bridges: the (context) bridge');
  for (const i of items) assert.match(i.id, /^[A-Za-z0-9-]+$/);
});

test('missing sources show as "not yet", never as dead links; results link only once published', () => {
  const [s] = buildCalendarItems(base);
  assert.equal(s.links.find((l) => l.label === 'Video').href, null);
  assert.equal(s.links.find((l) => l.label === 'Ballot results').href, null);
  const pub = buildCalendarItems({ ...base, sessions: [{ ...session, ballot: { ...session.ballot, published: true } }] });
  assert.equal(pub[0].links.find((l) => l.label === 'Ballot results').href, '/ballots#ballot-2026-12-14');
  assert.equal(pub.find((i) => i.kind === 'vote').status, 'Results published');
});

test('no windows before the host opens the review', () => {
  const items = buildCalendarItems({ ...base, sessions: [{ ...session, review: null, screening: null, ballot: null }] });
  assert.deepEqual(items.map((i) => i.kind), ['session']);
});

test('planned sessions: confirmed subjects only, never over a real session, at 10 AM Pacific (DST-aware)', () => {
  const plan = [
    { date: '2026-12-14', subject: 'dup', status: 'confirmed' },
    { date: '2026-12-21', subject: 'Retrospective', status: 'confirmed' },
    { date: '2026-12-28', subject: 'maybe', status: 'proposed' },
    { date: '2027-03-15', subject: 'Spring', status: 'confirmed' },
  ];
  const items = buildCalendarItems({ ...base, plan }).filter((i) => i.status === 'Planned');
  assert.deepEqual(items.map((i) => i.title), ['Retrospective', 'Spring']);
  assert.equal(items[0].start, '2026-12-21T18:00:00Z');
  assert.equal(items[1].start, '2027-03-15T17:00:00Z');
  assert.equal(pacificToIso('2026-11-30', '10:00'), '2026-11-30T18:00:00Z');
});

test('book club and deadlines', () => {
  const items = buildCalendarItems({
    ...base,
    sessions: [],
    bookClub: [{ id: '2026-12-14', chapter: 'Rights', startsAt: '2026-12-14T10:00:00-08:00', durationMin: 30 }],
    deadlines: [{ id: 'x', at: '2026-12-13T08:00:00Z', title: 'Filing', summary: 's' }],
  });
  assert.deepEqual(items.map((i) => [i.kind, i.id, i.status]), [
    ['deadline', 'deadline-x', 'Done'],
    ['club', 'club-2026-12-14', 'Held'],
  ]);
  assert.equal(items[1].end, '2026-12-14T18:30:00Z');
});

test('windows sit on the day by their hours: an 8 PM opening starts five sixths into the day', () => {
  const [, review] = buildCalendarItems(base);
  const mon = new Date(2026, 11, 14);
  const seg = daySegment(review, mon);
  assert.ok(Math.abs(seg.left - 20 / 24) < 1e-9);
  assert.ok(Math.abs(seg.width - 4 / 24) < 1e-9);
  assert.equal(seg.isStart, true);
  assert.equal(seg.isEnd, false);
  const tue = daySegment(review, new Date(2026, 11, 15));
  assert.deepEqual(tue, { left: 0, width: 1, isStart: false, isEnd: false });
  const wed = daySegment(review, new Date(2026, 11, 16));
  assert.equal(wed.isEnd, true);
  assert.ok(Math.abs(wed.width - 20 / 24) < 1e-9);
  assert.equal(daySegment(review, new Date(2026, 11, 17)), null);
  // A narrow first piece passes its label to the next day; Monday rows always carry one.
  assert.equal(labelOnSegment(seg, review, mon, true), false);
  assert.equal(labelOnSegment(tue, review, new Date(2026, 11, 15), false), true);
  assert.equal(labelOnSegment(wed, review, new Date(2026, 11, 16), false), false);
});

test('day lists: points on their start day, windows on every day they touch', () => {
  const items = buildCalendarItems(base);
  assert.deepEqual(pointItemsOn(items, new Date(2026, 11, 14)).map((i) => i.kind), ['session']);
  assert.deepEqual(itemsTouching(items, new Date(2026, 11, 16)).map((i) => i.kind), ['review', 'screen']);
  assert.deepEqual(itemsTouching(items, new Date(2026, 11, 17)).map((i) => i.kind), ['screen', 'vote']);
});

test('month grid: Monday first, whole weeks, December 2026 starts on Mon 30 Nov', () => {
  const w = monthWeeks('2026-12');
  assert.equal(w.length, 5);
  assert.equal(w[0][0].getDate(), 30);
  assert.equal(w[4][6].getDate(), 3);
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
});

// ---------------------------------------------------------------- search

const docs = [
  {
    slug: 'a', title: 'Old', date: '2026-11-23', href: '/events/a',
    turns: [{ t: 10, speaker: 'Ann Lee', text: 'A bridge is a new primitive.' }],
  },
  {
    slug: 'b', title: 'New', date: '2026-12-14', href: '/events/b',
    turns: [
      { t: 5, speaker: 'Ann Lee', text: 'Mail me at ann@example.org or call +1 (415) 555-0100 about the bridge, see https://x.y/z' },
      { t: 99.7, speaker: 'Bo Removed', text: 'The bridge registry matters.' },
      { t: 120, speaker: 'Cy', text: 'Context bridges connect pages.' },
    ],
  },
];

test('search: all words must match, newest session first, hits link to the second', () => {
  const r = searchTranscripts(docs, { q: 'bridge' });
  assert.deepEqual(r.hits.map((h) => [h.slug, h.t]), [['b', 5], ['b', 99], ['b', 120], ['a', 10]]);
  assert.equal(searchTranscripts(docs, { q: 'bridge registry' }).total, 1);
  assert.equal(searchTranscripts(docs, { q: '"new primitive"' }).total, 1);
  assert.equal(searchTranscripts(docs, { q: '' }).total, 0);
  assert.deepEqual(queryTerms('  Bridge, "Context Bridges" x '), ['bridge', 'context bridges']);
});

test('search: speaker filter, with or without words', () => {
  assert.deepEqual(searchTranscripts(docs, { q: 'bridge', speaker: 'ann lee' }).hits.map((h) => h.slug), ['b', 'a']);
  assert.equal(searchTranscripts(docs, { speaker: 'Cy' }).total, 1);
});

test('privacy: no emails, phone numbers or links in results; removed people never come back', () => {
  const r = searchTranscripts(docs, { q: 'bridge' });
  const all = JSON.stringify(r);
  assert.doesNotMatch(all, /@example|555|https?:/);
  assert.equal(searchTranscripts(docs, { q: 'ann example' }).total, 0);
  const excluded = new Set(['bo removed']);
  assert.ok(!searchTranscripts(docs, { q: 'registry', excluded }).total);
  assert.ok(!searchTranscripts(docs, { speaker: 'Bo Removed', excluded }).total);
  assert.deepEqual(speakerList(docs, excluded).map((x) => x.name), ['Ann Lee', 'Cy']);
  assert.equal(scrubText('ok 2026 and 15'), 'ok 2026 and 15');
});

test('privacy: no email address survives in any published transcript', () => {
  const dir = new URL('../src/data/', import.meta.url);
  const files = readdirSync(dir).filter((f) => /^(listening|meta-governance)-.*-transcript\.json$/.test(f));
  assert.ok(files.length >= 5);
  for (const f of files) {
    const turns = JSON.parse(readFileSync(new URL(f, dir), 'utf8')).turns;
    for (const t of turns) assert.doesNotMatch(scrubText(t.text), /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, `${f} ${t.t}`);
  }
});

test('past gatherings outside the registry: their own page, recording, slides and Luma; a registry session wins', () => {
  const meetings = [
    { date: '2026-10-19', start: '2026-10-19T11:30:00-07:00', end: '2026-10-19T13:00:00-07:00', title: 'Bring the Chapters Together', subtitle: 'DP Roundup', summary: 'Integrate.', pageHref: '/roundups/2026-10-19', lumaUrl: 'https://luma.com/8aiegsj7', recordingHref: null, deckUrl: 'https://docs.google.com/presentation/d/x/edit' },
    { date: '2026-12-14', start: '2026-12-14T10:00:00-08:00', end: '2026-12-14T11:30:00-08:00', title: 'dup', subtitle: 'x', summary: 'x', pageHref: '/x' },
  ];
  const items = buildCalendarItems({ ...base, meetings }).filter((i) => i.kind === 'session');
  assert.deepEqual(items.map((i) => i.id), ['meeting-2026-10-19', 'session-listening-2026-12-14']);
  assert.equal(items[0].start, '2026-10-19T18:30:00Z');
  assert.equal(items[0].status, 'Held');
  assert.deepEqual(items[0].links.map((l) => l.label), ['Meeting page', 'Slides', 'Luma']);
  assert.ok(items[0].links.every((l) => l.href));
});

test('every deck on the calendar is a Google Slides link, keyed by a meeting date', () => {
  const decks = JSON.parse(readFileSync(new URL('../src/data/meeting-decks.json', import.meta.url), 'utf8')).decks;
  for (const [date, url] of Object.entries(decks)) {
    assert.match(date, /^2026-\d{2}-\d{2}$/);
    assert.match(url, /^https:\/\/docs\.google\.com\/presentation\/d\/[\w-]+\/edit$/);
  }
});

// "Shared this day": Substack and social posts in the day modal (owner, 15 Dec 2026).
import { mergeShares, parseSubstackArchive, parseSubstackFeedItems, shareIntents, sharesOnDay, socialShares, timeFromPostUrl } from '../src/lib/calendar/shares-core.ts';

const pub = { key: 'gometa', label: 'Go Meta', url: 'https://gometa.substack.com' };

test('social post times are read from the ids in their URLs', () => {
  assert.equal(timeFromPostUrl('https://x.com/bridgitdao/status/2123183213598462445')?.slice(0, 16), '2026-11-18T22:34');
  assert.equal(timeFromPostUrl('https://www.linkedin.com/feed/update/urn:li:activity:7528950345763500032/')?.slice(0, 16), '2026-11-18T22:40');
  assert.equal(timeFromPostUrl('https://www.tiktok.com/@bridgitdao/video/7709676204630101278')?.slice(0, 16), '2026-11-19T00:41');
  assert.equal(timeFromPostUrl('https://www.instagram.com/reel/Df5z_qnsYvg/')?.slice(0, 16), '2026-11-19T00:38');
  assert.equal(timeFromPostUrl('https://youtu.be/OYohHLm6JCA'), null);
});

test('social entries without a time anywhere are left out; the data file all dates', () => {
  const got = socialShares([{ url: 'https://youtu.be/OYohHLm6JCA' }, { url: 'https://youtu.be/x', at: '2026-11-18T20:00:00Z', title: 'Film' }, { url: 'javascript:alert(1)', at: '2026-11-18T20:00:00Z' }]);
  assert.deepEqual(got.map((x) => [x.source, x.title, x.action]), [['YouTube', 'Film', 'Like and share on YouTube']]);
  const file = JSON.parse(readFileSync(new URL('../src/data/social-posts.json', import.meta.url), 'utf8'));
  assert.equal(socialShares(file.posts).length, file.posts.length);
});

test('Substack archive and feed: public posts only, https links, merged once by URL', () => {
  const archive = [
    { id: 1, title: 'Bridges', canonical_url: 'https://gometa.substack.com/p/bridges', post_date: '2026-12-14T17:00:00.000Z', audience: 'everyone' },
    { id: 2, title: 'Paid', canonical_url: 'https://gometa.substack.com/p/paid', post_date: '2026-12-14T18:00:00.000Z', audience: 'only_paid' },
    { id: 3, title: 'Bad', canonical_url: 'http://gometa.substack.com/p/bad', post_date: '2026-12-14T18:00:00.000Z' },
  ];
  const a = parseSubstackArchive(archive, pub);
  assert.deepEqual(a.map((x) => x.title), ['Bridges']);
  assert.equal(parseSubstackArchive({ error: 'x' }, pub).length, 0);
  const xml = '<rss><channel><title>G</title><item><title><![CDATA[Bridges]]></title><link>https://gometa.substack.com/p/bridges</link><pubDate>Mon, 14 Dec 2026 17:00:00 GMT</pubDate></item><item><title>Older &amp; wiser</title><link>https://gometa.substack.com/p/older</link><pubDate>Mon, 07 Dec 2026 17:00:00 GMT</pubDate></item></channel></rss>';
  const f = parseSubstackFeedItems(xml, pub);
  assert.deepEqual(f.map((x) => x.title), ['Bridges', 'Older & wiser']);
  assert.deepEqual(mergeShares(a, f).map((x) => x.title), ['Bridges', 'Older & wiser']);
});

test('shares land on the reader\'s local day, and every share gets share links', () => {
  const shares = socialShares([{ url: 'https://x.com/bridgitdao/status/2123183213598462445' }, { url: 'https://www.tiktok.com/@bridgitdao/video/7709676204630101278' }]);
  // 22:34Z and 00:41Z next day are both 18 Nov in Los Angeles.
  assert.equal(sharesOnDay(shares, new Date(2026, 10, 18)).length, 2);
  assert.equal(sharesOnDay(shares, new Date(2026, 10, 19)).length, 0);
  const intents = shareIntents('Bridges', 'https://gometa.substack.com/p/bridges');
  assert.deepEqual(intents.map((x) => x.key), ['x', 'linkedin', 'bluesky', 'whatsapp', 'email']);
  assert.ok(intents.every((x) => x.href.includes(encodeURIComponent('https://gometa.substack.com/p/bridges'))));
});
