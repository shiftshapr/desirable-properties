import { normalizeMl } from '@/lib/dp-steering';

/** Pure parts of the Version 1.1 front-matter review (see v11-front-matter.server.ts). */

export type FrontMatterDoc = {
  key: string;
  mlNumber: string;
  title: string;
  open: number;
  rail: string | null;
};

export type FrontMatterList = {
  documents: FrontMatterDoc[];
  members: string[];
  source: 'council' | 'list' | null;
  votesNeeded: number;
  viewerIsSteering: boolean;
};

const RAIL_BY_KEY: Record<string, string> = {
  Cover: 'book_cover',
  Foreword: 'foreword',
  About: 'about',
  Acknowledgements: 'acknowledgements',
  Introduction: 'ml-draft-026',
  Contents: 'contents',
  Rights: 'rights',
  // Gov Hub's steering key for the closing chapter (What Becomes Possible), the book's last rail.
  Applications: 'applications',
};

/** Book order: cover, foreword, about, acknowledgements, introduction, the Rights chapter, the Contents page, then the closing chapter. */
const ORDER = ['Cover', 'Foreword', 'About', 'Acknowledgements', 'Introduction', 'Rights', 'Contents', 'Applications'];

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

export function normalizeFrontMatter(raw: FrontMatterRaw): FrontMatterList {
  const documents = (raw.documents || [])
    .map((d) => {
      const ml = normalizeMl(d.ml_number || '');
      const key = String(d.key || '').trim();
      if (!ml || !key) return null;
      return { key, mlNumber: ml, title: String(d.title || key), open: Number(d.open) || 0, rail: railForKey(key) };
    })
    .filter((d): d is FrontMatterDoc => d !== null);
  return {
    documents: sortFrontMatter(documents),
    members: (raw.members || []).map((m) => String(m.name || '').trim()).filter(Boolean),
    source: raw.source === 'council' || raw.source === 'list' ? raw.source : null,
    votesNeeded: Number(raw.votes_needed) || 2,
    viewerIsSteering: Boolean(raw.viewer_is_steering),
  };
}


/**
 * A request sent with the Acknowledgements request form (desirableproperties.org/acknowledgements/request), as Gov
 * Hub's /api/dp/acknowledgements/requests/steering/ lists it for the steering committee (owner, 14 Dec 2026). Open
 * means new (needs a decision) or accepted (decided, but the change is not in the text yet). Emails, notes and
 * images stay on Gov Hub's review page. A request the owner has settled carries an outcome: a record, nothing to do.
 */
export type AckRequestItem = {
  id: string;
  reference: string;
  kindLabel: string;
  requestedName: string | null;
  currentName: string | null;
  callForInput: string | null;
  targetList: string | null;
  contribution: string | null;
  contributionUrl: string | null;
  status: 'new' | 'accepted' | 'done';
  createdAt: string | null;
  nextStep: string | null;
  outcome: { done: string[]; note: string | null; published: boolean } | null;
};

export type AckRequestsReview = { items: AckRequestItem[]; reviewPath: string | null };

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

function ackOutcome(v: unknown): AckRequestItem['outcome'] {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const done = (Array.isArray(o.done) ? o.done : []).map(str).filter((s): s is string => Boolean(s));
  return done.length ? { done, note: str(o.note), published: o.published === true } : null;
}

/** Gov Hub's steering list of Acknowledgements requests, or null when the viewer may not see it. Pure. */
export function normalizeAckRequests(raw: unknown): AckRequestsReview | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.ok !== true || r.viewer_can_review !== true || !Array.isArray(r.items)) return null;
  const items: AckRequestItem[] = [];
  for (const it of r.items) {
    if (!it || typeof it !== 'object') continue;
    const i = it as Record<string, unknown>;
    const id = str(i.id);
    const reference = str(i.reference);
    const outcome = ackOutcome(i.outcome);
    const status =
      i.status === 'new' || i.status === 'accepted' || (i.status === 'done' && outcome) ? i.status : null;
    if (!id || !reference || !status) continue;
    const url = str(i.contribution_url);
    items.push({
      id,
      reference,
      kindLabel: str(i.kind_label) || 'Change request',
      requestedName: str(i.requested_name),
      currentName: str(i.current_name),
      callForInput: str(i.call_for_input),
      targetList: str(i.target_list),
      contribution: str(i.contribution),
      contributionUrl: url && /^https?:\/\//i.test(url) ? url : null,
      status,
      createdAt: str(i.created_at),
      nextStep: outcome ? null : str(i.next_step),
      outcome,
    });
  }
  const path = str(r.review_path);
  return { items, reviewPath: path && path.startsWith('/') ? path : null };
}
