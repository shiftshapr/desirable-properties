// Estate Substack panel: feed parsing, site → publication map, and a cache that stays fresh but never rolls back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import {
  createSubstackCache,
  parseSubstackFeed,
  publicationForSite,
  SUBSTACK_PUBLICATIONS,
} from '../src/lib/estate-substack.ts';

const item = ({ title, slug, date, sub = 'A subtitle', img = true }) => `
    <item>
      <title><![CDATA[${title}]]></title>
      <description><![CDATA[${sub}]]></description>
      <link>https://gometa.substack.com/p/${slug}</link>
      <guid isPermaLink="false">https://gometa.substack.com/p/${slug}</guid>
      <dc:creator><![CDATA[Daveed Benjamin]]></dc:creator>
      <pubDate>${date}</pubDate>
      ${img ? `<enclosure url="https://substack-post-media.s3.amazonaws.com/public/images/${slug}.png" length="0" type="image/png"/>` : ''}
      <content:encoded><![CDATA[<p>Body &amp; more</p>]]></content:encoded>
    </item>`;

const feed = (items, built = 'Wed, 10 Dec 2026 03:00:00 GMT') => `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/" version="2.0">
  <channel>
    <title><![CDATA[Pro Human-Nature-AI]]></title>
    <description><![CDATA[Channel description]]></description>
    <link>https://gometa.substack.com</link>
    <image><url>https://substackcdn.com/image/fetch/logo.png</url><title>Pro Human-Nature-AI</title><link>https://gometa.substack.com</link></image>
    <lastBuildDate>${built}</lastBuildDate>
    ${items.join('\n')}
  </channel>
</rss>`;

const NEW = item({ title: 'Where Are All the Digital Knowledge Builders?', slug: 'digital-knowledge-builders', date: 'Wed, 10 Dec 2026 02:00:00 GMT' });
const OLD = item({ title: 'Superintelligently Wrong', slug: 'superintelligently-wrong', date: 'Wed, 03 Dec 2026 16:00:00 GMT', img: false });

test('parses the channel title, build date and newest post', () => {
  const f = parseSubstackFeed(feed([NEW, OLD]));
  assert.equal(f.title, 'Pro Human-Nature-AI');
  assert.equal(f.builtAt, '2026-12-10T03:00:00.000Z');
  assert.equal(f.post.title, 'Where Are All the Digital Knowledge Builders?');
  assert.equal(f.post.url, 'https://gometa.substack.com/p/digital-knowledge-builders');
  assert.equal(f.post.publishedAt, '2026-12-10T02:00:00.000Z');
  assert.equal(f.post.subtitle, 'A subtitle');
  assert.match(f.post.image, /digital-knowledge-builders\.png$/);
});

test('picks the newest post by date even if the feed is out of order', () => {
  assert.equal(parseSubstackFeed(feed([OLD, NEW])).post.title, 'Where Are All the Digital Knowledge Builders?');
});

test('a feed with no posts has no post', () => {
  assert.equal(parseSubstackFeed(feed([])).post, null);
});

test('maps each estate site to its Substack (owner, 2026-12-10)', () => {
  const want = {
    'themetalayer.org': 'gometa', 'hub.themetalayer.org': 'gometa', 'www.bridgit.io': 'gometa',
    'desirableproperties.org': 'gometa', 'staging.desirableproperties.org': 'gometa', 'interfacehub.net': 'gometa',
    'webfour.foundation': 'gometa', 'canopi.live': 'layers', 'app.canopi.live': 'layers', 'brc333.xyz': 'layers',
    'www.theoverweb.org': 'layers', 'daveedbenjamin.com': 'livethestory', 'decentralizedintel.agency': 'dia',
    'https://www.theoverweb.org/council/': 'layers', 'example.com': null, 'notbridgit.io': null, '': null,
  };
  for (const [site, pub] of Object.entries(want)) assert.equal(publicationForSite(site), pub, site);
  assert.equal(SUBSTACK_PUBLICATIONS.gometa.url, 'https://gometa.substack.com');
  assert.equal(SUBSTACK_PUBLICATIONS.layers.url, 'https://bridgit.substack.com');
  assert.equal(SUBSTACK_PUBLICATIONS.livethestory.url, 'https://livethestory.substack.com');
  assert.equal(SUBSTACK_PUBLICATIONS.dia.url, 'https://deintelligencia.substack.com');
  for (const p of Object.values(SUBSTACK_PUBLICATIONS)) {
    assert.ok(existsSync(new URL(`../public${p.image}`, import.meta.url)), `brand image ${p.image} is committed`);
  }
});

function harness(responses) {
  let t = 0; const calls = [];
  const cache = createSubstackCache({
    ttlMs: 1000,
    now: () => t,
    fetchText: async (url) => {
      calls.push(url);
      const r = responses.shift();
      if (r instanceof Error) throw r;
      return { ok: true, status: 200, text: r };
    },
  });
  return { cache, calls, tick: (ms) => { t += ms; } };
}

test('reads /feed, serves the cached copy within the ttl, refetches after it', async () => {
  const h = harness([feed([OLD]), feed([NEW, OLD])]);
  const a = await h.cache.get('gometa');
  assert.equal(h.calls[0], 'https://gometa.substack.com/feed');
  assert.equal(a.ok, true);
  assert.equal(a.subscribe, 'https://gometa.substack.com/subscribe');
  assert.equal(a.brandImage, '/estate/substack/gometa.webp');
  assert.equal(a.post.title, 'Superintelligently Wrong');
  h.tick(999);
  assert.equal((await h.cache.get('gometa')).post.title, 'Superintelligently Wrong');
  assert.equal(h.calls.length, 1);
  h.tick(2);
  assert.equal((await h.cache.get('gometa')).post.title, 'Where Are All the Digital Knowledge Builders?');
  assert.equal(h.calls.length, 2);
});

test('a stored (older) copy of the feed never rolls the panel back', async () => {
  const h = harness([feed([NEW, OLD]), feed([OLD], 'Sun, 30 Nov 2026 00:00:00 GMT')]);
  await h.cache.get('gometa');
  h.tick(1001);
  const b = await h.cache.get('gometa');
  assert.equal(b.post.title, 'Where Are All the Digital Knowledge Builders?');
  assert.equal(b.ok, true);
});

test('when Substack fails, serves the last good copy; with none, not ok', async () => {
  const h = harness([feed([NEW]), new Error('down'), new Error('down')]);
  await h.cache.get('gometa');
  h.tick(1001);
  const b = await h.cache.get('gometa');
  assert.equal(b.ok, true);
  assert.equal(b.stale, true);
  assert.equal(b.post.title, 'Where Are All the Digital Knowledge Builders?');
  const c = await h.cache.get('layers');
  assert.equal(c.ok, false);
  assert.equal(c.post, null);
});

test('concurrent reads share one request', async () => {
  const h = harness([feed([NEW])]);
  await Promise.all([h.cache.get('gometa'), h.cache.get('gometa'), h.cache.get('gometa')]);
  assert.equal(h.calls.length, 1);
});
