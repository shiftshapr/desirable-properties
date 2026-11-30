import { OPTION_PROVENANCE } from '@/data/sessions/option-provenance';
import { SESSION_OCCURRENCES } from '@/data/sessions/occurrences';
import { provenanceId, publicProvenance, type OptionProvenance } from '@/lib/sessions/option-provenance-core';
import { isDraftVisible } from '@/lib/sessions/session-phases';

const BY_ID = new Map(OPTION_PROVENANCE.map((r) => [r.id, r]));

/** The record for one ballot option, or null when there is none. */
export function provenanceFor(session: string, question: string, option: string): OptionProvenance | null {
  return BY_ID.get(provenanceId(session, question, option)) ?? null;
}

/**
 * Every record that may be shown publicly at `now`, in the order of the data file (session, then question, then
 * option): a session's draft ballot options stay out until its draft is visible (draftVisibleAt).
 */
export function allProvenance(now: Date = new Date()): readonly OptionProvenance[] {
  return publicProvenance(OPTION_PROVENANCE, (session) => {
    const occurrence = SESSION_OCCURRENCES.find((o) => o.slug === session);
    return Boolean(occurrence && !isDraftVisible(occurrence, now));
  });
}
