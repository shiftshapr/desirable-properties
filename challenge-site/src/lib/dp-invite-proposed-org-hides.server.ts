import 'server-only';

import { existsSync, readFileSync } from 'node:fs';

export type ProposedOrgHideEntry = {
  email: string;
  reason?: string;
};

export type ProposedOrgHideBundle = {
  generated_at: string;
  count: number;
  entries: ProposedOrgHideEntry[];
};

const EMPTY_BUNDLE: ProposedOrgHideBundle = {
  generated_at: '',
  count: 0,
  entries: [],
};

let cached: ProposedOrgHideBundle | null = null;

function parseBundle(raw: unknown): ProposedOrgHideBundle {
  if (!raw || typeof raw !== 'object') return EMPTY_BUNDLE;
  const doc = raw as Partial<ProposedOrgHideBundle> & { entries?: unknown };
  const entries: ProposedOrgHideEntry[] = [];
  if (Array.isArray(doc.entries)) {
    for (const row of doc.entries) {
      if (!row || typeof row !== 'object') continue;
      const email = String((row as ProposedOrgHideEntry).email || '')
        .trim()
        .toLowerCase();
      if (!email.includes('@')) continue;
      const reason =
        typeof (row as ProposedOrgHideEntry).reason === 'string'
          ? String((row as ProposedOrgHideEntry).reason).trim()
          : undefined;
      entries.push(reason ? { email, reason } : { email });
    }
  }
  const generated_at =
    typeof doc.generated_at === 'string' && doc.generated_at.trim()
      ? doc.generated_at.trim()
      : '';
  return {
    generated_at,
    count: typeof doc.count === 'number' && doc.count >= 0 ? doc.count : entries.length,
    entries,
  };
}

function loadFromEnvEmails(): ProposedOrgHideBundle | null {
  const raw = process.env.DP_INVITE_PROPOSED_ORG_HIDE_EMAILS;
  if (!raw?.trim()) return null;
  const emails = raw
    .split(/[,;\s]+/)
    .map((part) => part.trim().toLowerCase())
    .filter((email) => email.includes('@'));
  if (!emails.length) return EMPTY_BUNDLE;
  return {
    generated_at: new Date().toISOString(),
    count: emails.length,
    entries: emails.map((email) => ({ email, reason: 'proposed org/non-person hide' })),
  };
}

/**
 * Reviewed org/non-person hide list for invite filters. Never commit the production file:
 * set DP_INVITE_PROPOSED_ORG_HIDES_PATH to a server-local JSON file ({ generated_at, entries: [{ email, reason? }] }),
 * or DP_INVITE_PROPOSED_ORG_HIDE_EMAILS as a comma-separated email list.
 */
export function readProposedOrgHideBundle(): ProposedOrgHideBundle {
  if (cached) return cached;

  const filePath = process.env.DP_INVITE_PROPOSED_ORG_HIDES_PATH?.trim();
  if (filePath && existsSync(filePath)) {
    try {
      const raw = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
      cached = parseBundle(raw);
      return cached;
    } catch {
      cached = EMPTY_BUNDLE;
      return cached;
    }
  }

  const fromEnv = loadFromEnvEmails();
  cached = fromEnv ?? EMPTY_BUNDLE;
  return cached;
}

/** Test helper – clears the in-process cache after env/path changes. */
export function resetProposedOrgHideCacheForTests(): void {
  cached = null;
}