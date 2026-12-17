import 'server-only';
import { LEARNING_PADS, type LearningPad } from '@/data/learning-pads';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { LISTING_SITE, mergeLearningPads, parseListed, type ListedPad } from '@/lib/pads/listed-pads-core';

/** How long a Gov Hub answer is reused (seconds). A pad published on Gov Hub shows here within this time. */
const REVALIDATE_SECONDS = 120;

/**
 * The pads this environment's Gov Hub lists for this site (staging reads staging Gov Hub). Empty when Gov Hub does
 * not answer: callers then fall back to the pads named in code.
 */
export async function listedPads(): Promise<ListedPad[]> {
  const base = GOVHUB_PUBLIC_BASE_URL.replace(/\/$/, '');
  try {
    const r = await fetch(`${base}/api/pads/?site=${encodeURIComponent(LISTING_SITE)}`, {
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json' },
    });
    if (!r.ok) return [];
    return parseListed(await r.json());
  } catch (err) {
    console.warn('[pads] Gov Hub pad list unavailable:', err instanceof Error ? err.message : err);
    return [];
  }
}

/** Learning pads to show on this site: Gov Hub's list merged with the ones still named in code. */
export async function learningPads(): Promise<LearningPad[]> {
  return mergeLearningPads(LEARNING_PADS, await listedPads());
}

export async function findLearningPad(slug: string): Promise<LearningPad | null> {
  return (await learningPads()).find((p) => p.slug === slug) ?? null;
}
