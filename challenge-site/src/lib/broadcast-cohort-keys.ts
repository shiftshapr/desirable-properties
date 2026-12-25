/**
 * What the broadcast panel needs in the browser about recipient groups: the shapes and small helpers. The groups
 * themselves come from /api/admin/broadcast?view=cohorts, which checks for a site admin first.
 */
import type { BroadcastCohortKey } from '@/data/dp-broadcast-cohorts';

export type { BroadcastCohortKey };

export type BroadcastCohortPerson = { name: string; email: string };

/** One recipient group as the admin API returns it. `members` is empty for groups built from the live audience. */
export type BroadcastCohort = {
  key: BroadcastCohortKey;
  label: string;
  description?: string;
  members: BroadcastCohortPerson[];
};

export function normalizeBroadcastEmail(email: string | null | undefined): string {
  return String(email || '')
    .trim()
    .toLowerCase();
}

export function cohortUsesDpChallengeFilters(cohort: BroadcastCohortKey): boolean {
  return cohort === 'dp_challenge';
}

export function cohortRecipientKeyForEmail(email: string): string {
  return `cohort:${normalizeBroadcastEmail(email)}`;
}
