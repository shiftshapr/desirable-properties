import type { BallotDefinition } from '@/lib/ballots/ballot-core';
import { BALLOT_2026_11_16 } from '@/data/sessions/2026-11-16-ballot';
import { BALLOT_2026_11_23 } from '@/data/sessions/2026-11-23-ballot';
import { BALLOT_2026_11_30 } from '@/data/sessions/2026-11-30-ballot';
import { BALLOT_2026_12_07 } from '@/data/sessions/2026-12-07-ballot';

/**
 * The 7 Dec ballot follows the clock (its times come from the session store, see registry.ts), so it has no literal
 * window. The ops tools that read this list (ballot-admin.mjs, which box2's close-out uses to publish results, and
 * apply-process-settings.mjs) need one: these are the store's times as production shows them
 * (/api/ballots/listening-2026-12-07, 14 Dec 2026). Pages and the vote API do not read this list.
 */
const BALLOT_2026_12_07_WINDOW = { opensAt: '2026-12-11T04:40:00.000Z', closesAt: '2026-12-14T12:40:00.000Z' };

/** Session ballots by slug (the occurrence page's slug). Add one when a new occurrence page gets a ballot. */
export const SESSION_BALLOTS: Readonly<Record<string, BallotDefinition>> = {
  [BALLOT_2026_11_16.slug]: BALLOT_2026_11_16,
  [BALLOT_2026_11_23.slug]: BALLOT_2026_11_23,
  [BALLOT_2026_11_30.slug]: BALLOT_2026_11_30,
  [BALLOT_2026_12_07.slug]: { ...BALLOT_2026_12_07, ...BALLOT_2026_12_07_WINDOW },
};
