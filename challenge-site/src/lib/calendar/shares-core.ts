/**
 * "Shared this day" on /calendar's day modal (owner, 15 Dec 2026): the Substack posts and social posts the estate
 * sent that day, so people can read, like, restack or repost them. They show in the day modal only, not on the grid.
 *
 * - Substack posts come from each estate publication's public archive (Substack's /api/v1/archive JSON), with the
 *   RSS feed as a fallback (it only holds the newest ~20 posts).
 * - Social posts come from src/data/social-posts.json. A post's time is read from its own id where the network
 *   puts one there (X, LinkedIn, TikTok, Instagram), so an entry needs only its URL; others give `at`.
 *
 * Pure: no path-alias imports, so node --test can load this file directly.
 */

export type ShareKind = 'substack' | 'social';

export type Share = {
  id: string;
  kind: ShareKind;
  /** "Go Meta", "Layers", "X", "LinkedIn", … */
  source: string;
  title: string;
  url: string;
  /** ISO 8601 */
  at: string;
  /** What a supporter does with it: "Read, like and restack", "Repost on X", … */
  action: string;
};

export type SubstackSource = { key: string; label: string; url: string };

const PAGE = /^https:\/\//;

function httpsUrl(s: unknown): string | null {
  if (typeof s !== 'string' || !PAGE.test(s.trim())) return null;
  try {
    return new URL(s.trim()).toString();
  } catch {
    return null;
  }
}

function iso(s: unknown): string | null {
  if (typeof s !== 'string' && typeof s !== 'number') return null;
  const t = typeof s === 'number' ? s : Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

function safeId(s: string): string {
  return s.replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

const SUBSTACK_ACTION = 'Read, like and restack';

/** Posts from Substack's archive JSON (an array of posts). Paid-only posts and drafts are left out. */
export function parseSubstackArchive(json: unknown, pub: SubstackSource): Share[] {
  if (!Array.isArray(json)) return [];
  const out: Share[] = [];
  for (const p of json) {
    if (!p || typeof p !== 'object') continue;
    const r = p as Record<string, unknown>;
    const url = httpsUrl(r.canonical_url);
    const at = iso(r.post_date);
    const title = typeof r.title === 'string' ? r.title.trim() : '';
    if (!url || !at || !title) continue;
    if (r.audience === 'only_paid' || r.is_published === false) continue;
    out.push({ id: safeId(`ss-${pub.key}-${r.id ?? r.slug ?? url}`), kind: 'substack', source: pub.label, title, url, at, action: SUBSTACK_ACTION });
  }
  return out;
}

function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function tag(xml: string, name: string): string {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  if (!m) return '';
  const v = m[1].trim();
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return (cdata ? cdata[1] : decode(v)).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

/** Every post in a Substack RSS feed (the fallback when the archive can't be read). */
export function parseSubstackFeedItems(xml: string, pub: SubstackSource): Share[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return items.flatMap((item) => {
    const url = httpsUrl(tag(item, 'link'));
    const title = tag(item, 'title');
    const at = iso(tag(item, 'pubDate'));
    return url && title && at ? [{ id: safeId(`ss-${pub.key}-${url}`), kind: 'substack' as const, source: pub.label, title, url, at, action: SUBSTACK_ACTION }] : [];
  });
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** When a social post was made, read from the id in its URL; null where the URL carries no time. */
export function timeFromPostUrl(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, '');
  const at = (ms: bigint | number) => {
    const n = Number(ms);
    // Sane range only: 2010 to 2100.
    return n > 1262304000000 && n < 4102444800000 ? new Date(n).toISOString() : null;
  };
  if (host === 'x.com' || host === 'twitter.com') {
    const m = u.pathname.match(/\/status\/(\d{15,20})/);
    return m ? at((BigInt(m[1]) >> BigInt(22)) + BigInt(1288834974657)) : null;
  }
  if (host === 'linkedin.com') {
    const m = decodeURIComponent(u.pathname).match(/(?:activity|share|ugcPost)[:-](\d{18,20})/);
    return m ? at(BigInt(m[1]) >> BigInt(22)) : null;
  }
  if (host === 'tiktok.com') {
    const m = u.pathname.match(/\/video\/(\d{18,20})/);
    return m ? at((BigInt(m[1]) >> BigInt(32)) * BigInt(1000)) : null;
  }
  if (host === 'instagram.com') {
    const m = u.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{8,12})/);
    if (!m) return null;
    let n = BigInt(0);
    for (const c of m[1]) n = n * BigInt(64) + BigInt(B64.indexOf(c));
    return at((n >> BigInt(23)) + BigInt(1314220021721));
  }
  return null;
}

const NETWORK: Array<[RegExp, string]> = [
  [/(^|\.)(x|twitter)\.com$/, 'X'],
  [/(^|\.)linkedin\.com$/, 'LinkedIn'],
  [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)bsky\.app$/, 'Bluesky'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  [/(^|\.)facebook\.com$/, 'Facebook'],
  [/(^|\.)substack\.com$/, 'Substack Notes'],
];

export function networkOf(url: string): string {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '');
    return NETWORK.find(([re]) => re.test(h))?.[1] ?? h;
  } catch {
    return 'Link';
  }
}

const ACTION: Record<string, string> = {
  X: 'Repost on X',
  LinkedIn: 'Repost on LinkedIn',
  TikTok: 'Share on TikTok',
  Instagram: 'Share the Instagram post',
  Bluesky: 'Repost on Bluesky',
  YouTube: 'Like and share on YouTube',
  Facebook: 'Share on Facebook',
  'Substack Notes': 'Restack the note',
};

export type SocialEntry = { url: string; title?: string; at?: string };

/** Social posts from the data file. An entry with no time of its own and none in its URL is left out. */
export function socialShares(entries: readonly SocialEntry[]): Share[] {
  return entries.flatMap((e) => {
    const url = httpsUrl(e.url);
    if (!url) return [];
    const at = iso(e.at) ?? timeFromPostUrl(url);
    if (!at) return [];
    const network = networkOf(url);
    return [{ id: safeId(`so-${url}`), kind: 'social' as const, source: network, title: e.title?.trim() || `Post on ${network}`, url, at, action: ACTION[network] ?? 'Open and share' }];
  });
}

/** One list, newest first, each URL once. */
export function mergeShares(...lists: readonly Share[][]): Share[] {
  const seen = new Set<string>();
  return lists
    .flat()
    .sort((a, b) => b.at.localeCompare(a.at))
    .filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)));
}

/** Shares made on the reader's local day that starts at `dayStart`, oldest first. */
export function sharesOnDay(shares: readonly Share[], dayStart: Date): Share[] {
  const a = dayStart.getTime();
  const b = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() + 1).getTime();
  return shares.filter((s) => {
    const t = Date.parse(s.at);
    return t >= a && t < b;
  }).sort((x, y) => x.at.localeCompare(y.at));
}

/** "Post your own" links for one share: plain URLs, no third-party scripts. */
export function shareIntents(title: string, url: string): { key: string; label: string; href: string }[] {
  const t = encodeURIComponent(title);
  const u = encodeURIComponent(url);
  const both = encodeURIComponent(`${title} ${url}`);
  return [
    { key: 'x', label: 'X', href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { key: 'linkedin', label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { key: 'bluesky', label: 'Bluesky', href: `https://bsky.app/intent/compose?text=${both}` },
    { key: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${both}` },
    { key: 'email', label: 'Email', href: `mailto:?subject=${t}&body=${both}` },
  ];
}
