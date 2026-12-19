import type { AdminInviteSendRecord } from '@/lib/admin-invite-api';

export type ProposedOrgHideCatalog = {
  generatedAt: string | null;
  count: number;
  emails: ReadonlySet<string>;
  reasonsByEmail: ReadonlyMap<string, string>;
};

export const EMPTY_PROPOSED_ORG_HIDE_CATALOG: ProposedOrgHideCatalog = {
  generatedAt: null,
  count: 0,
  emails: new Set(),
  reasonsByEmail: new Map(),
};

export function proposedOrgHideCatalogFromEntries(
  generatedAt: string | null | undefined,
  entries: Array<{ email: string; reason?: string | null }>,
): ProposedOrgHideCatalog {
  const emails = new Set<string>();
  const reasonsByEmail = new Map<string, string>();
  for (const row of entries) {
    const email = (row.email || '').trim().toLowerCase();
    if (!email.includes('@')) continue;
    emails.add(email);
    const reason = (row.reason || '').trim();
    if (reason) reasonsByEmail.set(email, reason);
  }
  return {
    generatedAt: generatedAt?.trim() || null,
    count: emails.size,
    emails,
    reasonsByEmail,
  };
}

const RECENT_SEND_STATUSES = new Set(['sent', 'client_prepared']);

export function normalizeInviteEmail(email: string | null | undefined): string {
  return (email || '').trim().toLowerCase();
}

/** Latest send timestamp per recipient (ms since epoch), for statuses that count as outreach. */
export function buildRecentSendIndex(
  records: AdminInviteSendRecord[],
  statuses: ReadonlySet<string> = RECENT_SEND_STATUSES,
): Map<string, number> {
  const index = new Map<string, number>();
  for (const row of records) {
    if (!statuses.has(row.status)) continue;
    const email = normalizeInviteEmail(row.recipient_email);
    if (!email || !row.created_at) continue;
    const ts = Date.parse(row.created_at);
    if (Number.isNaN(ts)) continue;
    const prev = index.get(email);
    if (prev == null || ts > prev) index.set(email, ts);
  }
  return index;
}

export function wasSentWithinDays(
  email: string | null | undefined,
  sendIndex: Map<string, number>,
  days: number,
  nowMs: number = Date.now(),
): boolean {
  const normalized = normalizeInviteEmail(email);
  if (!normalized || days <= 0) return false;
  const sentAt = sendIndex.get(normalized);
  if (sentAt == null) return false;
  const windowMs = days * 24 * 60 * 60 * 1000;
  return nowMs - sentAt < windowMs;
}

export function isProposedOrgHide(
  email: string | null | undefined,
  catalog: ProposedOrgHideCatalog,
): boolean {
  const normalized = normalizeInviteEmail(email);
  return Boolean(normalized && catalog.emails.has(normalized));
}

export function proposedOrgHideReason(
  email: string | null | undefined,
  catalog: ProposedOrgHideCatalog,
): string | null {
  const normalized = normalizeInviteEmail(email);
  if (!normalized) return null;
  return catalog.reasonsByEmail.get(normalized) ?? null;
}

export type InviteListFilterOptions = {
  excludeRecentSends: boolean;
  recentSendDays: number;
  hideOrgAddresses: boolean;
  sendIndex: Map<string, number>;
  proposedOrgHides: ProposedOrgHideCatalog;
};

export function passesInviteListFilters(
  email: string | null | undefined,
  opts: InviteListFilterOptions,
): boolean {
  if (opts.hideOrgAddresses && isProposedOrgHide(email, opts.proposedOrgHides)) return false;
  if (opts.excludeRecentSends && wasSentWithinDays(email, opts.sendIndex, opts.recentSendDays)) {
    return false;
  }
  return true;
}