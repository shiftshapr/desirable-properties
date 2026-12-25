import type { AdminInviteSendRecord } from '@/lib/admin-invite-api';

/** Addresses the "Hide org/non-person addresses" filter hides, from /api/admin/invite-ai/contact-filters. */
export type OrgHideList = {
  generatedAt: string;
  entries: Array<{ email: string; reason: string }>;
};

/** Reason per lowercased address. */
export type OrgHideIndex = ReadonlyMap<string, string>;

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

export function buildOrgHideIndex(list: OrgHideList | null): OrgHideIndex {
  return new Map((list?.entries || []).map((row) => [normalizeInviteEmail(row.email), row.reason]));
}

export function proposedOrgHideReason(
  email: string | null | undefined,
  orgHides: OrgHideIndex,
): string | null {
  return orgHides.get(normalizeInviteEmail(email)) ?? null;
}

export type InviteListFilterOptions = {
  excludeRecentSends: boolean;
  recentSendDays: number;
  hideOrgAddresses: boolean;
  orgHides: OrgHideIndex;
  sendIndex: Map<string, number>;
};

export function passesInviteListFilters(
  email: string | null | undefined,
  opts: InviteListFilterOptions,
): boolean {
  if (opts.hideOrgAddresses && opts.orgHides.has(normalizeInviteEmail(email))) return false;
  if (opts.excludeRecentSends && wasSentWithinDays(email, opts.sendIndex, opts.recentSendDays)) {
    return false;
  }
  return true;
}
