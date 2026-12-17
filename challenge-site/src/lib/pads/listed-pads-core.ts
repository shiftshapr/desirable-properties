/**
 * Pads that Gov Hub lists for this site (interface-gov-hub docs/PAD-LISTING.md): a pad whose definition has
 * `listing.sites` with desirableproperties.org shows here by itself, with no change to this site. Owner, 17 Dec 2026:
 * "pads deployed without PRs based on Gov Hub data", staging first, then production with one click.
 *
 * Pure: the server module fetches GET /api/pads/?site=desirableproperties.org; this merges it with the pads still
 * named in code (src/data/learning-pads.ts), which stay as a fallback when Gov Hub does not answer.
 */
import type { LearningPad } from '@/data/learning-pads';

export const LISTING_SITE = 'desirableproperties.org';

/** One pad as GET /api/pads/?site= returns it. */
export type ListedPad = {
  layer: string;
  slug: string;
  kind: string;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  sessions?: string[];
  publishedAt?: string | null;
  govHubUrl?: string;
};

const SLUG = /^[a-z0-9-]{1,80}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The usable pads in a Gov Hub answer: anything malformed is dropped, never shown. */
export function parseListed(body: unknown): ListedPad[] {
  const pads = (body as { pads?: unknown })?.pads;
  if (!Array.isArray(pads)) return [];
  const out: ListedPad[] = [];
  for (const p of pads as Record<string, unknown>[]) {
    if (!p || typeof p !== 'object') continue;
    const { layer, slug, kind, title } = p;
    if (typeof layer !== 'string' || !SLUG.test(layer) || typeof slug !== 'string' || !SLUG.test(slug)) continue;
    if (typeof kind !== 'string' || typeof title !== 'string' || !title.trim()) continue;
    out.push({
      layer,
      slug,
      kind,
      title: title.trim(),
      subtitle: typeof p.subtitle === 'string' ? p.subtitle : null,
      description: typeof p.description === 'string' ? p.description : null,
      sessions: Array.isArray(p.sessions) ? (p.sessions as unknown[]).filter((d): d is string => typeof d === 'string' && DATE.test(d)) : [],
      publishedAt: typeof p.publishedAt === 'string' ? p.publishedAt : null,
      govHubUrl: typeof p.govHubUrl === 'string' && p.govHubUrl.startsWith('https://') ? p.govHubUrl : undefined,
    });
  }
  return out;
}

/**
 * Learning pads to show: Gov Hub's listed learning pads, then any pad named only in code. A Gov Hub entry wins for
 * the same slug (its title, description and session dates are the live ones). Two Gov Hub layers with the same slug:
 * the first wins, since this site's pages are /pads/learn/<slug>.
 */
export function mergeLearningPads(code: readonly LearningPad[], listed: readonly ListedPad[]): LearningPad[] {
  const out: LearningPad[] = [];
  const seen = new Set<string>();
  for (const p of listed) {
    if (p.kind !== 'learning' || seen.has(p.slug)) continue;
    seen.add(p.slug);
    const fromCode = code.find((c) => c.slug === p.slug);
    out.push({
      slug: p.slug,
      layer: p.layer,
      title: p.title,
      description: p.description || p.subtitle || fromCode?.description || '',
      forSessions: p.sessions?.length ? p.sessions : fromCode?.forSessions,
    });
  }
  for (const c of code) if (!seen.has(c.slug)) out.push(c);
  return out;
}

/** Learning pads that belong to a session date. */
export function learningPadsFor(pads: readonly LearningPad[], date: string): LearningPad[] {
  return pads.filter((p) => p.forSessions?.includes(date));
}
