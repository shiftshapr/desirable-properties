import 'server-only';

/**
 * Data for the site admin panels that must stay on the server. Import it only from a route that has already checked
 * for a site admin, never from a component. scripts/admin-panel-data.test.mjs keeps it out of the browser bundles.
 */
import { BROADCAST_COHORTS, cohortMembersForKey } from '@/data/dp-broadcast-cohorts';
import proposedOrgHides from '@/data/dp-invite-proposed-org-hides.json';
import type { BroadcastCohort } from '@/lib/broadcast-cohort-keys';
import type { OrgHideList } from '@/lib/dp-invite-contact-filters';

export function broadcastCohorts(): BroadcastCohort[] {
  return BROADCAST_COHORTS.map(({ key, label, description }) => ({
    key,
    label,
    description,
    members: cohortMembersForKey(key),
  }));
}

export function orgHideList(): OrgHideList {
  return {
    generatedAt: proposedOrgHides.generated_at,
    entries: proposedOrgHides.entries.map(({ email, reason }) => ({ email, reason })),
  };
}
