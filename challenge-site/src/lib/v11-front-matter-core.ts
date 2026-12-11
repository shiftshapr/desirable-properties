import { normalizeMl } from '@/lib/dp-steering';
import type { RawProposal } from '@/lib/pads/proposal-pad-core';

/** Pure parts of the Version 1.1 front-matter review (see v11-front-matter.server.ts). */

export type FrontMatterDoc = {
  key: string;
  mlNumber: string;
  title: string;
  open: number;
  rail: string | null;
  proposals: RawProposal[];
};

export type FrontMatterReview = {
  documents: FrontMatterDoc[];
  members: string[];
  source: 'council' | 'list' | null;
  votesNeeded: number;
  viewerIsSteering: boolean;
  /** False when Gov Hub had no front-matter list (older Gov Hub): the static list was used. */
  live: boolean;
};

const RAIL_BY_KEY: Record<string, string> = {
  Cover: 'book_cover',
  Foreword: 'foreword',
  About: 'about',
  Acknowledgements: 'acknowledgements',
  Introduction: 'ml-draft-026',
  Contents: 'contents',
};

/** Book order: cover, foreword, about, acknowledgements, introduction, then the Contents page. */
const ORDER = ['Cover', 'Foreword', 'About', 'Acknowledgements', 'Introduction', 'Contents'];

export function railForKey(key: string): string | null {
  return RAIL_BY_KEY[key] ?? null;
}

export function sortFrontMatter<T extends { key: string }>(docs: T[]): T[] {
  const rank = (k: string) => (ORDER.indexOf(k) < 0 ? ORDER.length : ORDER.indexOf(k));
  return [...docs].sort((a, b) => rank(a.key) - rank(b.key));
}

export type FrontMatterRaw = {
  documents?: Array<{ key?: string; ml_number?: string; title?: string; open?: number }>;
  members?: Array<{ name?: string }>;
  source?: string;
  votes_needed?: number;
  viewer_is_steering?: boolean;
};

export type FrontMatterList = Omit<FrontMatterReview, 'live' | 'documents'> & { documents: Omit<FrontMatterDoc, 'proposals'>[] };

export function normalizeFrontMatter(raw: FrontMatterRaw): FrontMatterList {
  const documents = (raw.documents || [])
    .map((d) => {
      const ml = normalizeMl(d.ml_number || '');
      const key = String(d.key || '').trim();
      if (!ml || !key) return null;
      return { key, mlNumber: ml, title: String(d.title || key), open: Number(d.open) || 0, rail: railForKey(key) };
    })
    .filter((d): d is Omit<FrontMatterDoc, 'proposals'> => d !== null);
  return {
    documents: sortFrontMatter(documents),
    members: (raw.members || []).map((m) => String(m.name || '').trim()).filter(Boolean),
    source: raw.source === 'council' || raw.source === 'list' ? raw.source : null,
    votesNeeded: Number(raw.votes_needed) || 2,
    viewerIsSteering: Boolean(raw.viewer_is_steering),
  };
}

