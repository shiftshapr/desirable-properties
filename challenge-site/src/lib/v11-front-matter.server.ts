import 'server-only';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { FRONT_MATTER } from '@/lib/dp-steering';
import {
  normalizeAckRequests,
  normalizeFrontMatter,
  type AckRequestsReview,
  type FrontMatterRaw as Raw,
} from '@/lib/v11-front-matter-core';

export type { AckRequestsReview };

/**
 * Version 1.1 front-matter review (owner, 11 Dec 2026): the DP council is the steering committee and reviews and
 * edits the proposals on the book's front matter, the Contents included. Gov Hub's public
 * /api/doc/steering/front-matter/ lists the documents for its own database (the Contents and Foreword are found by
 * title, so their ML numbers differ between production and dev); a Gov Hub without it falls back to FRONT_MATTER.
 */

/** True when Gov Hub (or, without its list, FRONT_MATTER) counts this ML number as front matter. */
export async function isFrontMatterMl(ml: string): Promise<boolean> {
  try {
    const res = await fetch(`${GOVHUB_PUBLIC_BASE_URL}/api/doc/steering/front-matter/`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return normalizeFrontMatter((await res.json()) as Raw).documents.some((d) => d.mlNumber === ml);
  } catch {
    /* fall through */
  }
  return FRONT_MATTER.some((f) => f.ml === ml);
}

/**
 * Open requests from the Acknowledgements request form, for a signed-in steering member (or super admin); null for
 * anyone else or when Gov Hub cannot be reached (owner, 14 Dec 2026: form requests reach the council on their own).
 */
export async function loadAckRequests(idToken: string | null): Promise<AckRequestsReview | null> {
  if (!idToken) return null;
  try {
    const res = await fetch(`${GOVHUB_PUBLIC_BASE_URL}/api/dp/acknowledgements/requests/steering/`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${idToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    return normalizeAckRequests(await res.json());
  } catch {
    return null;
  }
}
