/**
 * Ballot table on the DP site's Postgres. Votes themselves live on Gov Hub (handoff/specs/pad-votes-govhub-api.md);
 * the site keeps only how an account arrived. CREATE IF NOT EXISTS, run on the first vote and by
 * scripts/ballot-admin.mjs. Page reads never run DDL.
 *
 * dp_ballot_vote_attribution  how an account arrived, written once on its first submission of a ballot and never on
 *                 later edits: message tags (first and last), Canopi referral label, channel and campaign, from the
 *                 dp_arrival cookie (src/lib/attribution/attribution-core.ts). Null when the cookie had nothing.
 *                 Read only as counts (ballot-admin attribution); it plays no part in the tally.
 *
 * The old dp_ballot and dp_ballot_vote tables (votes before 25 Nov 2026) are no longer read or written.
 */
export const BALLOT_ATTRIBUTION_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS dp_ballot_vote_attribution (
  ballot_slug TEXT NOT NULL,
  user_id TEXT NOT NULL,
  first_ref TEXT,
  last_ref TEXT,
  referral_code TEXT,
  referral_channel TEXT,
  utm_campaign TEXT,
  landed_at TIMESTAMPTZ,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (ballot_slug, user_id)
);
`;
