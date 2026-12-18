/**
 * Pads this site lists from Gov Hub instead of from files in this repo (owner ask, 17 Dec 2026: pads without pull
 * requests). Gov Hub (interface-gov-hub docs/PAD-SITE-PUBLISHING.md) gives each pad a "Show on
 * desirableproperties.org" switch and its session dates, and answers
 * GET /api/pads/<layer>/site/desirableproperties.org/?kind=learning. Staging reads the staging Gov Hub, production
 * the production one, so a pad shows on staging first and reaches production when its creator promotes it.
 *
 * Pure functions only (no "@/" imports), so node --test loads this file directly.
 */

export type SitePad = {
  slug: string;
  /** Gov Hub layer that holds the pad. */
  layer: string;
  title: string;
  description: string;
  /** Session dates (YYYY-MM-DD) whose subject this pad prepares: session pages and prep kits list it. */
  forSessions?: readonly string[];
};

export const SITE = 'desirableproperties.org';
export const SITE_PADS_LAYER = 'the-overweb';

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sitePadsUrl(govhubBase: string, kind: string, layer = SITE_PADS_LAYER): string {
  return `${govhubBase.replace(/\/$/, '')}/api/pads/${encodeURIComponent(layer)}/site/${SITE}/?kind=${encodeURIComponent(kind)}`;
}

function text(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/** Gov Hub's answer as this site's pads. Anything malformed is dropped, never shown; null if the answer is not a list. */
export function parseSitePads(body: unknown): SitePad[] | null {
  const pads = (body as { pads?: unknown } | null)?.pads;
  if (!Array.isArray(pads)) return null;
  const out: SitePad[] = [];
  const seen = new Set<string>();
  for (const raw of pads) {
    const p = (raw ?? {}) as Record<string, unknown>;
    const slug = text(p.slug, 80);
    const layer = text(p.layer, 80) || SITE_PADS_LAYER;
    const title = text(p.title, 200);
    if (!SLUG_RE.test(slug) || !SLUG_RE.test(layer) || !title || seen.has(slug)) continue;
    seen.add(slug);
    const sessions = Array.isArray(p.sessions) ? p.sessions.filter((d): d is string => typeof d === 'string' && DATE_RE.test(d)) : [];
    out.push({ slug, layer, title, description: text(p.description, 600), forSessions: sessions });
  }
  return out;
}

/**
 * What the site shows: Gov Hub's list, plus any pad still listed in this repo that Gov Hub does not list (pads from
 * before 17 Dec 2026, kept until their switch is on in production Gov Hub). Gov Hub wins for a pad in both, so
 * its title, description and session dates can change without a deploy. With no Gov Hub answer yet, the repo list.
 */
export function mergeSitePads(fromGovHub: readonly SitePad[] | null, inRepo: readonly SitePad[]): SitePad[] {
  if (!fromGovHub) return [...inRepo];
  const slugs = new Set(fromGovHub.map((p) => p.slug));
  return [...fromGovHub, ...inRepo.filter((p) => !slugs.has(p.slug))];
}

export function padsForSession(pads: readonly SitePad[], date: string): SitePad[] {
  return pads.filter((p) => p.forSessions?.includes(date));
}

/**
 * A small cache that keeps the last good answer. Fresh for `ttlMs`; after that the next read refetches, and if Gov
 * Hub fails (down, slow, a bad answer) the last good list keeps serving, so an outage never blanks a page.
 */
export function createLastGoodCache<T>(opts: { ttlMs: number; now?: () => number }) {
  const now = opts.now ?? Date.now;
  let good: { at: number; value: T } | null = null;
  let inflight: Promise<T | null> | null = null;

  async function get(fetcher: () => Promise<T | null>, fallback: () => Promise<T | null> = async () => null): Promise<T | null> {
    if (good && now() - good.at < opts.ttlMs) return good.value;
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const value = await fetcher().catch(() => null);
        if (value !== null) {
          good = { at: now(), value };
          return value;
        }
        if (good) return good.value;
        const seed = await fallback().catch(() => null);
        if (seed !== null) good = { at: 0, value: seed }; // stale on purpose: try Gov Hub again next time
        return seed;
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  }

  return { get, clear: () => { good = null; } };
}
