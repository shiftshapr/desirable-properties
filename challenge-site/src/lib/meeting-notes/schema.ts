/**
 * Notes to the next meeting (DP Postgres). CREATE IF NOT EXISTS on the first write. Page reads never run DDL.
 *
 * dp_meeting_note  one row per note for one session (session_date, YYYY-MM-DD). Never deleted: removed_at (by the
 *                  sender, with the token their browser kept; only its hash is stored), hidden_at (by the host, with a
 *                  reason), done_at (the host read it aloud or posted it). address_key is a salted hash of the sender's
 *                  address, used only for the per-address limits.
 * dp_meeting_note_reply  replies under a note (Daveed, 20 Dec 2026), same rules: never deleted, removed_at by the
 *                  replier's token, hidden_at by the host.
 */
export const MEETING_NOTES_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS dp_meeting_note (
  id UUID PRIMARY KEY,
  session_date TEXT NOT NULL,
  name TEXT,
  body TEXT NOT NULL CHECK (length(body) > 0),
  mode TEXT NOT NULL CHECK (mode IN ('read', 'chat')),
  user_id TEXT,
  address_key TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  remove_token_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  removed_at TIMESTAMPTZ,
  hidden_at TIMESTAMPTZ,
  hidden_by_user_id TEXT,
  hidden_by_name TEXT,
  hidden_reason TEXT,
  done_at TIMESTAMPTZ,
  done_by_name TEXT
);
CREATE INDEX IF NOT EXISTS dp_meeting_note_date ON dp_meeting_note (session_date, created_at);
-- Optional address for reply emails (never shown), and the token in each email's stop link.
ALTER TABLE dp_meeting_note ADD COLUMN IF NOT EXISTS notify_email TEXT;
ALTER TABLE dp_meeting_note ADD COLUMN IF NOT EXISTS notify_token TEXT;
-- Set by the stop link: no reply emails for this note, neither to notify_email nor to the signed-in sender's account.
ALTER TABLE dp_meeting_note ADD COLUMN IF NOT EXISTS notify_off BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS dp_meeting_note_notify_token ON dp_meeting_note (notify_token) WHERE notify_token IS NOT NULL;
CREATE TABLE IF NOT EXISTS dp_meeting_note_reply (
  id UUID PRIMARY KEY,
  note_id UUID NOT NULL REFERENCES dp_meeting_note (id),
  session_date TEXT NOT NULL,
  name TEXT,
  body TEXT NOT NULL CHECK (length(body) > 0),
  user_id TEXT,
  address_key TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  remove_token_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  removed_at TIMESTAMPTZ,
  hidden_at TIMESTAMPTZ,
  hidden_by_user_id TEXT,
  hidden_by_name TEXT,
  hidden_reason TEXT
);
CREATE INDEX IF NOT EXISTS dp_meeting_note_reply_date ON dp_meeting_note_reply (session_date, created_at);
`;
