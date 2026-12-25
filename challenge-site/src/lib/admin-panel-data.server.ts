import 'server-only';

/**
 * Data for the site admin panels that must stay on the server. Import it only from a route that has already checked
 * for a site admin, never from a component. scripts/admin-panel-data.test.mjs keeps it out of the browser bundles.
 */
import { BROADCAST_COHORTS, cohortMembersForKey } from '@/data/dp-broadcast-cohorts';
import type { BroadcastCohort } from '@/lib/broadcast-cohort-keys';
import type { OrgHideList } from '@/lib/dp-invite-contact-filters';
import { readProposedOrgHideBundle } from '@/lib/dp-invite-proposed-org-hides.server';

export function broadcastCohorts(): BroadcastCohort[] {
  return BROADCAST_COHORTS.map(({ key, label, description }) => ({
    key,
    label,
    description,
    members: cohortMembersForKey(key),
  }));
}

export function orgHideList(): OrgHideList {
  const bundle = readProposedOrgHideBundle();
  return {
    generatedAt: bundle.generated_at || '',
    entries: bundle.entries.map((row) => ({
      email: row.email,
      reason: row.reason ?? '',
    })),
  };
}