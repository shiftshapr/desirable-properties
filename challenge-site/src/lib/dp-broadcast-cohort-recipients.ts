import {
  cohortRecipientKeyForEmail,
  normalizeBroadcastEmail,
  type BroadcastCohortKey,
  type BroadcastCohortPerson,
} from '@/lib/broadcast-cohort-keys';

export type CohortRecipientBase = {
  key: string;
  userId: string | null;
  userName: string | null;
  email: string | null;
  workgroups: string[];
  hasSubmittedPatch?: boolean;
  patchCount?: number;
  patchDpIds?: string[];
  /** DPs where this person holds a co-editor seat (Gov Hub). */
  coEditorDps?: string[];
};

export type CohortRecipientRow = CohortRecipientBase & {
  cohortOnly?: boolean;
  cohortSource?: BroadcastCohortKey;
};

function syntheticCohortRow(person: BroadcastCohortPerson, cohort: BroadcastCohortKey): CohortRecipientRow {
  const normalized = normalizeBroadcastEmail(person.email);
  return {
    key: cohortRecipientKeyForEmail(normalized),
    userId: null,
    userName: person.name.trim() || normalized,
    email: normalized,
    workgroups: [],
    cohortOnly: true,
    cohortSource: cohort,
  };
}

/**
 * Apply cohort email filter to DP challenge audience rows.
 * For email-based cohorts, include matched participants plus the group's `members` who aren't participants.
 * The members come from the admin API, so the group is empty until that has answered.
 */
export function applyBroadcastCohortFilter(
  audience: CohortRecipientBase[],
  cohort: BroadcastCohortKey,
  members: BroadcastCohortPerson[] = [],
): CohortRecipientRow[] {
  if (cohort === 'co_editors') {
    return audience
      .filter((row) => row.coEditorDps?.length)
      .map((row) => ({ ...row, cohortOnly: false, cohortSource: cohort }));
  }
  if (cohort === 'all' || cohort === 'dp_challenge') {
    return audience.map((row) => ({ ...row, cohortOnly: false }));
  }

  const emailSet = new Set(members.map((person) => normalizeBroadcastEmail(person.email)));
  const matched: CohortRecipientRow[] = [];
  const matchedEmails = new Set<string>();

  for (const row of audience) {
    const email = normalizeBroadcastEmail(row.email);
    if (!email || !emailSet.has(email)) continue;
    matched.push({ ...row, cohortOnly: false, cohortSource: cohort });
    matchedEmails.add(email);
  }

  for (const person of members) {
    const normalized = normalizeBroadcastEmail(person.email);
    if (!normalized.includes('@') || matchedEmails.has(normalized)) continue;
    matched.push(syntheticCohortRow(person, cohort));
  }

  return matched.sort((a, b) => {
    const aName = (a.userName || a.email || a.key).toLowerCase();
    const bName = (b.userName || b.email || b.key).toLowerCase();
    return aName.localeCompare(bName);
  });
}

export function resolveBroadcastRecipientRow(
  key: string,
  audience: CohortRecipientBase[],
): CohortRecipientBase | null {
  const direct = audience.find((row) => row.key === key);
  if (direct) return direct;

  if (key.startsWith('cohort:')) {
    const email = key.slice('cohort:'.length).trim();
    if (!email.includes('@')) return null;
    const normalized = normalizeBroadcastEmail(email);
    const matched = audience.find((row) => normalizeBroadcastEmail(row.email) === normalized);
    if (matched) return matched;
  return {
    key,
    userId: null,
    userName: email,
    email: normalized,
    workgroups: [],
  };
  }

  return null;
}
