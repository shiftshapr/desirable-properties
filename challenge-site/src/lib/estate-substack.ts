/**
 * Estate Substack panel: which Substack each estate site promotes, and its latest post (owner decision, 2026-12-10).
 *
 * Every estate home page shows the latest post from one publication, below the estate promo panel
 * (public/estate/substack-panel.js, served by /api/estate/substack). Feeds are read server-side from
 * `<publication>/feed` and cached per process, so visitors never wait on Substack:
 *
 * - a fresh copy is served for `ttlMs`; after that the next request refetches (identical reads share one request)
 * - if Substack fails, the last good copy is served (marked `stale`) rather than an empty panel
 * - a fetched feed whose newest post is OLDER than the one already cached is ignored: a CDN or proxy serving a
 *   stored copy of the feed must not roll the panel back (a web fetcher served frozen gometa feeds in Dec 2026)
 *
 * No path-alias imports, so node --test can load this file directly.
 */

export type SubstackPubKey = 'gometa' | 'layers' | 'livethestory' | 'dia';

export type SubstackPublication = {
  key: SubstackPubKey;
  /** Publication home, no trailing slash. Empty until the owner names it: the panel then stays hidden. */
  url: string;
  /** Fallback title until the feed's own <title> is read. */
  title: string;
  /** Brand image (ChatGPT, 2026-12-10), a site path under public/: shown when a post has no image of its own. */
  image: string;
};

export const SUBSTACK_PUBLICATIONS: Record<SubstackPubKey, SubstackPublication> = {
  gometa: { key: 'gometa', url: 'https://gometa.substack.com', title: 'Pro Human-Nature-AI', image: '/estate/substack/gometa.webp' },
  layers: { key: 'layers', url: 'https://bridgit.substack.com', title: 'Layers', image: '/estate/substack/layers.webp' },
  livethestory: { key: 'livethestory', url: 'https://livethestory.substack.com', title: 'Best Thing Ever', image: '/estate/substack/livethestory.webp' },
  // DIA (owner, 2026-12-10)
  dia: { key: 'dia', url: 'https://deintelligencia.substack.com', title: 'Deintelligencia', image: '/estate/substack/dia.webp' },
};

/**
 * Site → publication, by host suffix (owner, 2026-12-10). `www.`, `staging.` and other subdomains match their apex,
 * so hub.themetalayer.org and staging.desirableproperties.org follow their site. A mount can override with data-pub.
 */
export const SITE_PUBLICATIONS: Array<[suffix: string, pub: SubstackPubKey]> = [
  // gometa: the Meta-Layer Initiative, Bridgit, Desirable Properties, Gov Hub, Web4
  ['themetalayer.org', 'gometa'],
  ['bridgit.io', 'gometa'],
  ['desirableproperties.org', 'gometa'],
  ['interfacehub.net', 'gometa'],
  ['webfour.foundation', 'gometa'],
  // Layers: Canopi, BRC333, the Overweb
  ['canopi.live', 'layers'],
  ['brc333.xyz', 'layers'],
  ['theoverweb.org', 'layers'],
  // Best Thing Ever: Daveed Benjamin
  ['daveedbenjamin.com', 'livethestory'],
  // DIA
  ['decentralizedintel.agency', 'dia'],
];

/**
 * Sites that carry the follow row (public/estate/follow-row.js) but no Substack panel: which publication the row links.
 * Kept apart from SITE_PUBLICATIONS, which also decides where the panel shows.
 */
export const FOLLOW_ONLY_PUBLICATIONS: Array<[suffix: string, pub: SubstackPubKey]> = [
  ['metawebbook.com', 'gometa'],
  ['prohumannatureai.com', 'gometa'],
  ['teilhardtest.com', 'gometa'],
  ['coordinationsummit.com', 'layers'],
  ['brc222.org', 'layers'],
  ['metawebpunks.xyz', 'layers'],
  ['moltlayer.io', 'layers'],
  ['breakthrough.travel', 'livethestory'],
];

export function isPubKey(v: unknown): v is SubstackPubKey {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(SUBSTACK_PUBLICATIONS, v);
}

/** Publication the follow row links for a site host: the panel's, else FOLLOW_ONLY_PUBLICATIONS. Null for other sites. */
export function followPublicationForSite(site: string | null | undefined): SubstackPubKey | null {
  return publicationForSite(site) ?? publicationForSite(site, FOLLOW_ONLY_PUBLICATIONS);
}

/** Publication for a site host (or a full URL). Null when the site is not in the estate map. */
export function publicationForSite(
  site: string | null | undefined,
  map: ReadonlyArray<readonly [suffix: string, pub: SubstackPubKey]> = SITE_PUBLICATIONS,
): SubstackPubKey | null {
  if (!site) return null;
  let host = String(site).trim().toLowerCase();
  try {
    if (host.includes('/')) host = new URL(host.includes('://') ? host : `https://${host}`).hostname;
  } catch {
    return null;
  }
  host = host.replace(/:\d+$/, '').replace(/\.$/, '');
  for (const [suffix, pub] of map) {
    if (host === suffix || host.endsWith(`.${suffix}`)) return pub;
  }
  return null;
}

export type SubstackPost = {
  title: string;
  url: string;
  /** ISO 8601 */
  publishedAt: string | null;
  subtitle: string;
  image: string | null;
};

export type SubstackLatest = {
  ok: boolean;
  pub: SubstackPubKey;
  title: string;
  home: string;
  subscribe: string;
  /** The publication's brand image, a site path (prefix with the serving origin). */
  brandImage: string;
  post: SubstackPost | null;
  /** When this copy was fetched from Substack (ISO). */
  fetchedAt: string | null;
  /** The feed's own lastBuildDate (ISO), if any. */
  feedBuiltAt: string | null;
  /** True when Substack could not be reached and the last good copy is served. */
  stale?: boolean;
  error?: string;
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

/** Text of the first <tag>…</tag> in `xml` (CDATA unwrapped, entities decoded, tags stripped). */
function tagText(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!m) return '';
  let v = m[1].trim();
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdata) v = cdata[1];
  else v = decodeEntities(v);
  return v.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function isoDate(s: string): string | null {
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

function httpsUrl(s: string | null | undefined): string | null {
  if (!s) return null;
  try {
    const u = new URL(s.trim());
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Parse a Substack RSS feed. Returns the channel title, build date and the newest item (by pubDate). */
export function parseSubstackFeed(xml: string): { title: string; builtAt: string | null; post: SubstackPost | null } {
  const channelHead = xml.split(/<item[\s>]/i)[0] || '';
  const title = tagText(channelHead, 'title');
  const builtAt = isoDate(tagText(channelHead, 'lastBuildDate'));
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  let best: SubstackPost | null = null;
  let bestAt = -Infinity;
  for (const item of items) {
    const url = httpsUrl(tagText(item, 'link'));
    const postTitle = tagText(item, 'title');
    if (!url || !postTitle) continue;
    const publishedAt = isoDate(tagText(item, 'pubDate'));
    const at = publishedAt ? Date.parse(publishedAt) : -Infinity;
    const enclosure = item.match(/<enclosure\b[^>]*\burl="([^"]+)"[^>]*>/i);
    const media = item.match(/<media:content\b[^>]*\burl="([^"]+)"[^>]*>/i);
    const image = httpsUrl(decodeEntities((enclosure || media)?.[1] || ''));
    const post: SubstackPost = {
      title: postTitle,
      url,
      publishedAt,
      subtitle: tagText(item, 'description').slice(0, 280),
      image,
    };
    // Substack lists newest first; still pick by date so a reordered feed can't show an old post.
    if (!best || at > bestAt) {
      best = post;
      bestAt = at;
    }
  }
  return { title, builtAt, post: best };
}

function postTime(p: SubstackPost | null | undefined): number {
  const t = p?.publishedAt ? Date.parse(p.publishedAt) : NaN;
  return Number.isFinite(t) ? t : -Infinity;
}

export function subscribeUrl(home: string): string {
  return home ? `${home}/subscribe` : '';
}

export type FetchText = (url: string) => Promise<{ ok: boolean; status: number; text: string }>;

/** Live feed read: no caches between us and Substack. */
export const fetchFeedText: FetchText = async (url) => {
  const res = await fetch(url, {
    cache: 'no-store',
    headers: {
      Accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.5',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      'User-Agent': 'desirableproperties.org estate-substack-panel',
    },
    signal: AbortSignal.timeout(8000),
  });
  return { ok: res.ok, status: res.status, text: res.ok ? await res.text() : '' };
};

export type SubstackCacheOptions = { ttlMs: number; fetchText?: FetchText; now?: () => number };

export function createSubstackCache(opts: SubstackCacheOptions) {
  const fetchText = opts.fetchText ?? fetchFeedText;
  const now = opts.now ?? Date.now;
  const good = new Map<SubstackPubKey, { at: number; value: SubstackLatest }>();
  const inflight = new Map<SubstackPubKey, Promise<SubstackLatest>>();

  async function load(pub: SubstackPubKey): Promise<SubstackLatest> {
    const p = SUBSTACK_PUBLICATIONS[pub];
    const base: SubstackLatest = {
      ok: false,
      pub,
      title: p.title,
      home: p.url,
      subscribe: subscribeUrl(p.url),
      brandImage: p.image,
      post: null,
      fetchedAt: null,
      feedBuiltAt: null,
    };
    if (!p.url) return { ...base, error: 'publication not configured' };
    const prev = good.get(pub);
    try {
      const res = await fetchText(`${p.url}/feed`);
      if (!res.ok) throw new Error(`feed HTTP ${res.status}`);
      const feed = parseSubstackFeed(res.text);
      if (!feed.post) throw new Error('feed has no posts');
      // Never roll back to an older post because a stored copy of the feed came back.
      if (prev && postTime(feed.post) < postTime(prev.value.post)) {
        const kept = { ...prev.value, fetchedAt: new Date(now()).toISOString() };
        good.set(pub, { at: now(), value: kept });
        return kept;
      }
      const value: SubstackLatest = {
        ...base,
        ok: true,
        title: feed.title || p.title,
        post: feed.post,
        fetchedAt: new Date(now()).toISOString(),
        feedBuiltAt: feed.builtAt,
      };
      good.set(pub, { at: now(), value });
      return value;
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      if (prev) {
        // Keep serving it, and wait a minute (at most the ttl) before asking Substack again.
        const stale = { ...prev.value, stale: true, error };
        good.set(pub, { at: now() - opts.ttlMs + Math.min(60_000, opts.ttlMs), value: stale });
        return stale;
      }
      return { ...base, error };
    }
  }

  function get(pub: SubstackPubKey): Promise<SubstackLatest> {
    const hit = good.get(pub);
    if (hit && now() - hit.at < opts.ttlMs) return Promise.resolve(hit.value);
    const pending = inflight.get(pub);
    if (pending) return pending;
    const run = load(pub).finally(() => inflight.delete(pub));
    inflight.set(pub, run);
    return run;
  }

  return { get, clear: () => good.clear() };
}
