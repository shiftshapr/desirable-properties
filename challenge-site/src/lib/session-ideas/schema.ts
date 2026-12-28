/**
 * Session ideas (DP Postgres). CREATE IF NOT EXISTS on the first write; page reads never run DDL.
 *
 * dp_session_idea           the sorted ideas of one session, as posted by box2's session-ideas job
 * dp_session_idea_status    what the host or the council added: the pad's address, what came back, a hold
 * dp_session_idea_voice     a credited person's own choice: name off, or their part taken back
 * dp_session_idea_version   Claude's first version of an idea, as made (versions.ts); its pad is on Gov Hub
 * dp_session_idea_response  notes and offers of help. Never deleted: withdrawn_at or hidden_at
 */
export const SESSION_IDEAS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS dp_session_idea (
  session TEXT NOT NULL,
  idea_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  idea JSONB NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (session, idea_id)
);
CREATE TABLE IF NOT EXISTS dp_session_idea_status (
  session TEXT NOT NULL,
  idea_id TEXT NOT NULL,
  status JSONB NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (session, idea_id)
);
CREATE TABLE IF NOT EXISTS dp_session_idea_voice (
  session TEXT NOT NULL,
  idea_id TEXT NOT NULL,
  person TEXT NOT NULL,
  choice TEXT NOT NULL CHECK (choice IN ('unnamed', 'withdrawn')),
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (session, idea_id, person)
);
CREATE TABLE IF NOT EXISTS dp_session_idea_version (
  session TEXT NOT NULL,
  idea_id TEXT NOT NULL,
  version JSONB NOT NULL,
  made_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (session, idea_id)
);
CREATE TABLE IF NOT EXISTS dp_session_idea_response (
  id UUID PRIMARY KEY,
  session TEXT NOT NULL,
  idea_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('note', 'help')),
  body TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  withdrawn_at TIMESTAMPTZ,
  hidden_at TIMESTAMPTZ,
  hidden_by_user_id TEXT,
  hidden_by_name TEXT,
  hidden_reason TEXT
);
CREATE INDEX IF NOT EXISTS dp_session_idea_response_session ON dp_session_idea_response (session, idea_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS dp_session_idea_one_offer ON dp_session_idea_response (session, idea_id, user_id)
  WHERE kind = 'help' AND withdrawn_at IS NULL;
`;
