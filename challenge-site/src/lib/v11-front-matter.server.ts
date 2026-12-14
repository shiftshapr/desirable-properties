import 'server-only';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { FRONT_MATTER } from '@/lib/dp-steering';
import { fetchDocProposals } from '@/lib/pads/proposal-pad.server';
import {
  normalizeAckRequests,
  normalizeFrontMatter,
  type AckRequestsReview,
  type FrontMatterDoc,
  type FrontMatterRaw as Raw,
  type FrontMatterReview,
} from '@/lib/v11-front-matter-core';

export type { AckRequestsReview, FrontMatterDoc, FrontMatterReview };

/**
 * Version 1.1 front-matter review (owner, 11 Dec 2026): the DP council is the steering committee and reviews and
 * edits the proposals on the book's front matter, the Contents included. Gov Hub's public
 * /api/doc/steering/front-matter/ lists the documents for its own database (the Contents and Foreword are found by
 * title, so their ML numbers differ between production and dev); a Gov Hub without it falls back to FRONT_MATTER.
 */

const KEY_BY_TITLE: Record<string, string> = {
  Cover: 'Cover',
  Foreword: 'Foreword',
  'About This Digital Monument': 'About',
  Acknowledgements: 'Acknowledgements',
  Introduction: 'Introduction',
  Contents: 'Contents',
};

export async function loadFrontMatterReview(idToken: string | null): Promise<FrontMatterReview> {
  let base: ReturnType<typeof normalizeFrontMatter> | null = null;
  try {
    const res = await fetch(`${GOVHUB_PUBLIC_BASE_URL}/api/doc/steering/front-matter/`, {
      headers: { Accept: 'application/json', ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) base = normalizeFrontMatter((await res.json()) as Raw);
  } catch {
    base = null;
  }
  const live = base !== null;
  const docs = base
    ? base.documents
    : FRONT_MATTER.map((f) => {
        const key = KEY_BY_TITLE[f.title] || f.title;
        return { key, mlNumber: f.ml, title: f.title, open: 0, rail: f.rail };
      });
  const withProposals = await Promise.all(
    docs.map(async (d) => {
      const all = (await fetchDocProposals(d.mlNumber)) || [];
      const proposals = all.filter((p) => String(p.status || '').toLowerCase() === 'pending');
      return { ...d, open: live ? d.open : proposals.length, proposals };
    }),
  );
  return {
    documents: withProposals,
    members: base?.members ?? [],
    source: base?.source ?? null,
    votesNeeded: base?.votesNeeded ?? 2,
    viewerIsSteering: base?.viewerIsSteering ?? false,
    live,
  };
}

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
