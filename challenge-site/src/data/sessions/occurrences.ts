import type { SessionOccurrence } from '@/lib/sessions/session-phases';
import { SESSION_ENTRIES } from '@/data/sessions/registry';

/**
 * Every listening-session occurrence as written in code (static facts: slug, titles, meeting times). Sessions are
 * added in src/data/sessions/registry.ts (SESSION_ENTRIES), the one list. For phase state, the ballot and the
 * screening with the host's admin actions applied, use resolvedSession / sessionOccurrences from the registry.
 */
export const SESSION_OCCURRENCES: readonly SessionOccurrence[] = SESSION_ENTRIES.map((e) => e.occurrence);
