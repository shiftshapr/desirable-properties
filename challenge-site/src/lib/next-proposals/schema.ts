/**
 * Proposals for the next session (DP Postgres). CREATE IF NOT EXISTS on the first write. Page reads never run DDL.
 *
 * dp_session_proposal  one row per proposal for one session (session_date, YYYY-MM-DD). Never deleted:
 *                      withdrawn_at (by the proposer) or hidden_at (by a council member, with a reason).
 * Supports are Gov Hub signals (pad_kind session_proposal); the old dp_session_proposal_support table is not used.
 */
export const NEXT_PROPOSALS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS dp_session_proposal (
  id UUID PRIMARY KEY,
  session_date TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(title) > 0),
  body TEXT NOT NULL CHECK (length(body) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  withdrawn_at TIMESTAMPTZ,
  hidden_at TIMESTAMPTZ,
  hidden_by_user_id TEXT,
  hidden_by_name TEXT,
  hidden_reason TEXT
);
CREATE INDEX IF NOT EXISTS dp_session_proposal_date ON dp_session_proposal (session_date, created_at);
`;
