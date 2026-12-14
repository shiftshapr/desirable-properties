import type { BallotDefinition } from '@/lib/ballots/ballot-core';
import { BALLOT_2026_11_16 } from '@/data/sessions/2026-11-16-ballot';
import { BALLOT_2026_11_23 } from '@/data/sessions/2026-11-23-ballot';
import { BALLOT_2026_11_30 } from '@/data/sessions/2026-11-30-ballot';

/**
 * The ballots written with literal times, by slug (kept for their tests). Not the full list: ballots that follow the clock
 * (from 7 Dec 2026) are only in the session registry (registry.ts), which the pages, the vote API and the ops scripts
 * (scripts/ops-ballots.mjs) read. Do not add new ballots here.
 */
export const SESSION_BALLOTS: Readonly<Record<string, BallotDefinition>> = {
  [BALLOT_2026_11_16.slug]: BALLOT_2026_11_16,
  [BALLOT_2026_11_23.slug]: BALLOT_2026_11_23,
  [BALLOT_2026_11_30.slug]: BALLOT_2026_11_30,
};
