import 'server-only';
import socialFile from '@/data/social-posts.json';
import { SUBSTACK_PUBLICATIONS } from '@/lib/estate-substack';
import {
  mergeShares,
  parseSubstackArchive,
  parseSubstackFeedItems,
  socialShares,
  type Share,
  type SocialEntry,
  type SubstackSource,
} from '@/lib/calendar/shares-core';

/**
 * Everything /calendar's day modal lists under "Shared this day". Substack is read server-side and cached per
 * process (30 minutes fresh; on failure the last good copy is served), so readers never wait on Substack.
 */

const TTL_MS = 30 * 60_000;
const SINCE = Date.parse('2026-01-01T00:00:00Z');
const PAGE = 50;
const MAX_PAGES = 6;

const SOURCES: SubstackSource[] = Object.values(SUBSTACK_PUBLICATIONS)
  .filter((p) => p.url)
  .map((p) => ({ key: p.key, label: p.key === 'gometa' ? 'Go Meta' : p.title, url: p.url }));

async function get(url: string, accept: string): Promise<Response> {
  return fetch(url, {
    cache: 'no-store',
    headers: { Accept: accept, 'User-Agent': 'desirableproperties.org calendar' },
    signal: AbortSignal.timeout(8000),
  });
}

async function loadPublication(pub: SubstackSource): Promise<Share[]> {
  const out: Share[] = [];
  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await get(`${pub.url}/api/v1/archive?sort=new&offset=${page * PAGE}&limit=${PAGE}`, 'application/json');
      if (!res.ok) throw new Error(`archive HTTP ${res.status}`);
      const json: unknown = await res.json();
      const posts = parseSubstackArchive(json, pub);
      out.push(...posts);
      const oldest = posts.length ? Date.parse(posts[posts.length - 1].at) : 0;
      if (!Array.isArray(json) || json.length < PAGE || oldest < SINCE) break;
    }
    if (out.length) return out;
    throw new Error('archive empty');
  } catch {
    const res = await get(`${pub.url}/feed`, 'application/rss+xml, application/xml;q=0.9, */*;q=0.5');
    if (!res.ok) throw new Error(`feed HTTP ${res.status}`);
    return parseSubstackFeedItems(await res.text(), pub);
  }
}

const good = new Map<string, { at: number; shares: Share[] }>();
const inflight = new Map<string, Promise<Share[]>>();

function publication(pub: SubstackSource): Promise<Share[]> {
  const hit = good.get(pub.key);
  if (hit && Date.now() - hit.at < TTL_MS) return Promise.resolve(hit.shares);
  const pending = inflight.get(pub.key);
  if (pending) return pending;
  const run = loadPublication(pub)
    .then((shares) => {
      good.set(pub.key, { at: Date.now(), shares });
      return shares;
    })
    .catch(() => {
      // Keep the last good copy; ask Substack again in a minute.
      if (hit) good.set(pub.key, { at: Date.now() - TTL_MS + 60_000, shares: hit.shares });
      return hit?.shares ?? [];
    })
    .finally(() => inflight.delete(pub.key));
  inflight.set(pub.key, run);
  return run;
}

export async function loadShares(): Promise<Share[]> {
  const substack = await Promise.all(SOURCES.map(publication));
  const social = socialShares((socialFile.posts ?? []) as SocialEntry[]);
  return mergeShares(...substack, social).filter((s) => Date.parse(s.at) >= SINCE);
}
