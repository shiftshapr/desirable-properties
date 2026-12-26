/**
 * What /contribution-activity and its API route may send. Hermes answers with each contributor's email address, so for
 * anyone but an admin every row is rebuilt here from a fixed list of fields: no email address leaves the server, and a
 * field Hermes adds later stays out until it is listed. Client-safe (types and pure functions).
 */
import { publicName } from '@/lib/public-name';

export type ContributionActivityDiscussLink = { label: string; href: string; messageId?: string | null };

export type ContributionActivityRow = {
  id: string;
  source: 'ledger' | 'orphan' | 'discuss';
  activitySource?: 'hermes' | 'discuss';
  sourceApp?: string | null;
  /** Tells contributors apart within one response. For admins it is the email address; for everyone else a number. */
  contributorKey: string;
  contributorName: string;
  /** Admins only; absent for everyone else. */
  contributorEmail?: string;
  draftRef: string;
  mode: 'draft' | 'publish';
  tagType?: string | null;
  proposalCount: number;
  proposalLabels: string[];
  filedAt: string | null;
  discussLinks: ContributionActivityDiscussLink[];
  status: string;
  orphan: boolean;
};

export type ContributionActivitySummary = {
  contributorCount: number;
  setsFiled: number;
  dpsTouched: number;
  threadsWithFiling: number;
  hermesPosts?: number;
  discussPosts?: number;
};

type Raw = Record<string, unknown>;

const EMAIL = /[^\s@<>"'(),;:]+(?:@|%40)[^\s@<>"'(),;:/?&#]+\.[a-z]{2,}/gi;
/** Free text and links from upstream, with any email address inside them taken out. */
const text = (v: unknown) => String(v ?? '').replace(EMAIL, '[email hidden]');
const emailOf = (row: Raw) => String(row.contributorEmail || '').trim().toLowerCase();

function links(raw: unknown): ContributionActivityDiscussLink[] {
  return (Array.isArray(raw) ? (raw as Raw[]) : []).map((l) => ({
    label: text(l.label),
    href: text(l.href),
    messageId: l.messageId ? text(l.messageId) : null,
  }));
}

/** Rows as the page shows them: `admin` keeps the email address, everyone else gets a name or "Participant". */
export function contributionRows(raw: unknown, { admin }: { admin: boolean }): ContributionActivityRow[] {
  const numbers = new Map<string, string>();
  return (Array.isArray(raw) ? (raw as Raw[]) : []).map((r, i) => {
    const email = emailOf(r);
    const who = email || String(r.contributorKey || '') || `row-${i}`;
    if (!numbers.has(who)) numbers.set(who, `c${numbers.size + 1}`);
    const name = typeof r.contributorName === 'string' ? r.contributorName : null;
    return {
      id: admin ? String(r.id) : text(r.id),
      source: r.source as ContributionActivityRow['source'],
      activitySource: r.activitySource as ContributionActivityRow['activitySource'],
      sourceApp: r.sourceApp ? text(r.sourceApp) : null,
      contributorKey: admin && email ? email : (numbers.get(who) as string),
      contributorName: admin ? name || email || 'Unknown' : publicName([name]),
      ...(admin && email ? { contributorEmail: email } : {}),
      draftRef: text(r.draftRef),
      mode: r.mode === 'draft' ? 'draft' : 'publish',
      tagType: r.tagType ? text(r.tagType) : null,
      proposalCount: Number(r.proposalCount) || 0,
      proposalLabels: (Array.isArray(r.proposalLabels) ? r.proposalLabels : []).map(text),
      filedAt: r.filedAt ? String(r.filedAt) : null,
      discussLinks: links(r.discussLinks),
      status: text(r.status),
      orphan: Boolean(r.orphan),
    };
  });
}

export function contributionSummary(raw: unknown): ContributionActivitySummary {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Raw;
  const n = (v: unknown) => Number(v) || 0;
  return {
    contributorCount: n(s.contributorCount),
    setsFiled: n(s.setsFiled),
    dpsTouched: n(s.dpsTouched),
    threadsWithFiling: n(s.threadsWithFiling),
    ...(s.hermesPosts === undefined ? {} : { hermesPosts: n(s.hermesPosts) }),
    ...(s.discussPosts === undefined ? {} : { discussPosts: n(s.discussPosts) }),
  };
}
