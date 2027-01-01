import pg from 'pg';

const { Pool } = pg;

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS dp_admin_user (
  email TEXT PRIMARY KEY,
  added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  added_by TEXT,
  protected BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS dp_site_modal (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  question TEXT,
  video_url TEXT,
  variant TEXT NOT NULL DEFAULT 'info',
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  duration_minutes INTEGER,
  status TEXT NOT NULL DEFAULT 'draft',
  sites JSONB NOT NULL DEFAULT '["all"]'::jsonb,
  audience TEXT NOT NULL DEFAULT 'public',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by TEXT,
  updated_by TEXT
);

CREATE INDEX IF NOT EXISTS dp_site_modal_updated ON dp_site_modal (updated_at DESC);

CREATE TABLE IF NOT EXISTS dp_blueberry_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  intro_text TEXT NOT NULL DEFAULT '',
  available BOOLEAN NOT NULL DEFAULT true,
  unavailable_message TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO dp_blueberry_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS dp_blueberry (
  id UUID PRIMARY KEY,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'challenge',
  govhub_message_id TEXT,
  govhub_url TEXT,
  dp_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  requires_acceptance BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  available_from TIMESTAMPTZ,
  available_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dp_blueberry_sort ON dp_blueberry (sort_order ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS dp_broadcast_log (
  id UUID PRIMARY KEY,
  subject TEXT NOT NULL,
  html TEXT NOT NULL DEFAULT '',
  text_body TEXT NOT NULL DEFAULT '',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_by TEXT,
  audience_filter JSONB,
  recipient_count INTEGER NOT NULL DEFAULT 0,
  success_count INTEGER NOT NULL DEFAULT 0,
  failure_count INTEGER NOT NULL DEFAULT 0,
  test_mode BOOLEAN NOT NULL DEFAULT false,
  recipients JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS dp_broadcast_log_sent ON dp_broadcast_log (sent_at DESC);

ALTER TABLE dp_broadcast_log ADD COLUMN IF NOT EXISTS font_id TEXT NOT NULL DEFAULT 'default';
ALTER TABLE dp_broadcast_log ADD COLUMN IF NOT EXISTS available_in_archive BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS dp_broadcast_log_archive ON dp_broadcast_log (sent_at DESC) WHERE available_in_archive = true;

CREATE TABLE IF NOT EXISTS dp_support_ticket (
  id UUID PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'open',
  subject TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  urgency TEXT NOT NULL DEFAULT 'non_blocking',
  category TEXT NOT NULL DEFAULT 'general',
  screenshot_acknowledged BOOLEAN NOT NULL DEFAULT false,
  user_id TEXT,
  email TEXT,
  handle TEXT,
  page_url TEXT,
  browser TEXT,
  os TEXT,
  canopi_mode TEXT,
  steps_to_reproduce TEXT,
  expected_behavior TEXT,
  actual_behavior TEXT,
  tried_already TEXT,
  diagnostic_bundle JSONB,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  has_screenshots BOOLEAN NOT NULL DEFAULT false,
  related_ticket_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  source TEXT NOT NULL DEFAULT 'dp_challenge',
  agent_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  draft_reply JSONB NOT NULL DEFAULT '{}'::jsonb,
  proposed_resolution TEXT,
  resolution TEXT,
  escalated_to_human BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS dp_support_ticket_queue ON dp_support_ticket (status, urgency, created_at ASC);
CREATE INDEX IF NOT EXISTS dp_support_ticket_user ON dp_support_ticket (user_id);
CREATE INDEX IF NOT EXISTS dp_support_ticket_updated ON dp_support_ticket (updated_at DESC);

ALTER TABLE dp_support_ticket ADD COLUMN IF NOT EXISTS blueberry_award JSONB;

CREATE TABLE IF NOT EXISTS dp_broadcast_preference (
  user_id TEXT PRIMARY KEY,
  email TEXT,
  do_not_send BOOLEAN NOT NULL DEFAULT false,
  unsubscribe_token TEXT UNIQUE,
  unsubscribed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dp_broadcast_preference_token ON dp_broadcast_preference (unsubscribe_token);

CREATE TABLE IF NOT EXISTS dp_broadcast_unsubscribe (
  token TEXT PRIMARY KEY,
  user_id TEXT,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Opt-outs for people with no account (Luma registrants, mailing-list signups): keyed by email.
CREATE TABLE IF NOT EXISTS dp_broadcast_email_optout (
  email TEXT PRIMARY KEY,
  opted_out_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL DEFAULT 'unsubscribe_link',
  token TEXT
);

CREATE INDEX IF NOT EXISTS dp_broadcast_unsubscribe_email ON dp_broadcast_unsubscribe (lower(email));

-- DP mailing-list preferences (one level + two toggles per address; src/lib/mail-prefs/mail-prefs-core.ts).
-- No row = defaults (key moments + reminders, both toggles on). history keeps every change and its reason.
CREATE TABLE IF NOT EXISTS dp_mail_preference (
  email TEXT PRIMARY KEY,
  level TEXT NOT NULL DEFAULT 'reminders',
  coeditor BOOLEAN NOT NULL DEFAULT true,
  book_club BOOLEAN NOT NULL DEFAULT true,
  paused_until TIMESTAMPTZ,
  left_at TIMESTAMPTZ,
  reason TEXT,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  govhub_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dp_invite_global_event (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  event_date TIMESTAMPTZ,
  description TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by TEXT,
  updated_by TEXT
);

CREATE INDEX IF NOT EXISTS dp_invite_global_event_sort ON dp_invite_global_event (sort_order ASC, updated_at DESC);

CREATE TABLE IF NOT EXISTS dp_invite_perspective (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  slug TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by TEXT,
  updated_by TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS dp_invite_perspective_slug ON dp_invite_perspective (slug);
CREATE INDEX IF NOT EXISTS dp_invite_perspective_sort ON dp_invite_perspective (sort_order ASC, updated_at DESC);

CREATE TABLE IF NOT EXISTS dp_event_series (
  id UUID PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT,
  description_md TEXT,
  hero_image_url TEXT,
  perspective_url TEXT,
  pathway_url TEXT,
  sessions_required_count INTEGER,
  series_type TEXT NOT NULL DEFAULT 'series',
  badge_code TEXT,
  pearl_badge_code TEXT,
  badge_image_url TEXT,
  badge_mint_preview_url TEXT,
  pearl_badge_image_url TEXT,
  pearl_badge_mint_preview_url TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by TEXT,
  updated_by TEXT
);

CREATE INDEX IF NOT EXISTS dp_event_series_sort ON dp_event_series (sort_order ASC, updated_at DESC);

CREATE TABLE IF NOT EXISTS dp_event_series_session (
  id UUID PRIMARY KEY,
  series_id UUID NOT NULL REFERENCES dp_event_series(id) ON DELETE CASCADE,
  session_number INTEGER NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  image_url TEXT,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  live_url TEXT,
  facilitator_blurb_md TEXT,
  perspective_section_anchor TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (series_id, session_number),
  UNIQUE (series_id, slug)
);

CREATE INDEX IF NOT EXISTS dp_event_series_session_series ON dp_event_series_session (series_id, sort_order ASC);

ALTER TABLE dp_event_series ADD COLUMN IF NOT EXISTS series_type TEXT NOT NULL DEFAULT 'series';
ALTER TABLE dp_event_series ALTER COLUMN badge_code DROP NOT NULL;

ALTER TABLE dp_event_series_session ADD COLUMN IF NOT EXISTS recording_url TEXT;

CREATE TABLE IF NOT EXISTS dp_event_series_pre_read (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES dp_event_series_session(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  minutes_estimate INTEGER
);

ALTER TABLE dp_event_series_pre_read ADD COLUMN IF NOT EXISTS minutes_estimate INTEGER;
ALTER TABLE dp_event_series_pre_read ADD COLUMN IF NOT EXISTS optional BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS dp_event_series_session_dp (
  session_id UUID NOT NULL REFERENCES dp_event_series_session(id) ON DELETE CASCADE,
  dp_id TEXT NOT NULL,
  PRIMARY KEY (session_id, dp_id)
);

CREATE TABLE IF NOT EXISTS dp_event_series_question_section (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES dp_event_series_session(id) ON DELETE CASCADE,
  section_key TEXT NOT NULL,
  title TEXT NOT NULL,
  pearl_stage TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (session_id, section_key)
);

CREATE TABLE IF NOT EXISTS dp_event_series_question (
  id UUID PRIMARY KEY,
  section_id UUID NOT NULL REFERENCES dp_event_series_question_section(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  help_text TEXT,
  field_type TEXT NOT NULL,
  required BOOLEAN NOT NULL DEFAULT false,
  ai_assist BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  min_length INTEGER,
  UNIQUE (section_id, field_key)
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'dp_event_series_question'
      AND column_name = 'max_length'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'dp_event_series_question'
      AND column_name = 'min_length'
  ) THEN
    ALTER TABLE dp_event_series_question RENAME COLUMN max_length TO min_length;
  END IF;
END $$;

ALTER TABLE dp_event_series_question ADD COLUMN IF NOT EXISTS min_length INTEGER;

CREATE TABLE IF NOT EXISTS dp_event_series_response (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES dp_event_series_session(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_email TEXT,
  attended_confirmed BOOLEAN NOT NULL DEFAULT false,
  ai_assist_used BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'draft',
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, user_id)
);

ALTER TABLE dp_event_series_response ADD COLUMN IF NOT EXISTS ai_assist_used BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS dp_event_series_response_user ON dp_event_series_response (user_id);

CREATE TABLE IF NOT EXISTS dp_event_series_answer (
  id UUID PRIMARY KEY,
  response_id UUID NOT NULL REFERENCES dp_event_series_response(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES dp_event_series_question(id) ON DELETE CASCADE,
  value_text TEXT,
  value_bool BOOLEAN,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (response_id, question_id)
);

CREATE TABLE IF NOT EXISTS dp_event_series_pearl (
  id UUID PRIMARY KEY,
  series_id UUID NOT NULL REFERENCES dp_event_series(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_email TEXT,
  patch_idea TEXT,
  socialize_url TEXT,
  socialize_note TEXT,
  feedback_summary TEXT,
  feedback_from TEXT,
  patch_verified BOOLEAN NOT NULL DEFAULT false,
  patch_verified_at TIMESTAMPTZ,
  patch_verified_source TEXT,
  patch_govhub_proposal_id TEXT,
  patch_canopi_message_id TEXT,
  patch_verified_href TEXT,
  patch_last_checked_at TIMESTAMPTZ,
  reflection TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (series_id, user_id)
);

CREATE TABLE IF NOT EXISTS dp_event_series_badge_grant (
  id UUID PRIMARY KEY,
  series_id UUID NOT NULL REFERENCES dp_event_series(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  badge_code TEXT NOT NULL,
  grant_type TEXT NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (series_id, user_id, badge_code)
);

CREATE TABLE IF NOT EXISTS dp_event_series_patch_lookup (
  id UUID PRIMARY KEY,
  pearl_id UUID NOT NULL REFERENCES dp_event_series_pearl(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  external_id TEXT NOT NULL,
  href TEXT,
  snippet TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  matched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pearl_id, source, external_id)
);

CREATE TABLE IF NOT EXISTS dp_hermes_workgroup_settings (
  workgroup_id TEXT PRIMARY KEY,
  confidence_threshold REAL NOT NULL DEFAULT 0.8,
  allowed_modes JSONB NOT NULL DEFAULT '["observer","facilitator"]'::jsonb,
  cooldown_minutes INTEGER NOT NULL DEFAULT 15,
  devils_advocate_mode TEXT NOT NULL DEFAULT 'request_only',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS dp_hermes_hand (
  id UUID PRIMARY KEY,
  workgroup_id TEXT NOT NULL,
  trigger_message_id TEXT NOT NULL,
  trigger_message_body TEXT NOT NULL DEFAULT '',
  trigger_author_user_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'raised',
  confidence REAL NOT NULL DEFAULT 0,
  teaser TEXT NOT NULL DEFAULT '',
  full_reply TEXT,
  requested_explicitly BOOLEAN NOT NULL DEFAULT false,
  visibility TEXT NOT NULL DEFAULT 'private',
  owner_user_id TEXT NOT NULL,
  shared_message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  opened_at TIMESTAMPTZ,
  shared_at TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS dp_hermes_hand_workgroup ON dp_hermes_hand (workgroup_id, created_at DESC);
CREATE INDEX IF NOT EXISTS dp_hermes_hand_owner ON dp_hermes_hand (owner_user_id, workgroup_id, status);
CREATE INDEX IF NOT EXISTS dp_hermes_hand_message ON dp_hermes_hand (workgroup_id, trigger_message_id);

ALTER TABLE dp_hermes_hand ADD COLUMN IF NOT EXISTS community_thread_id TEXT;
ALTER TABLE dp_hermes_hand ALTER COLUMN workgroup_id DROP NOT NULL;

CREATE TABLE IF NOT EXISTS dp_community_chat_message (
  id UUID PRIMARY KEY,
  community_thread_id TEXT NOT NULL,
  author_user_id TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'human',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  edited_at TIMESTAMPTZ
);

ALTER TABLE dp_community_chat_message ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS dp_community_chat_thread ON dp_community_chat_message (community_thread_id, created_at ASC);
CREATE INDEX IF NOT EXISTS dp_community_chat_thread_id ON dp_community_chat_message (community_thread_id, id);
CREATE INDEX IF NOT EXISTS dp_hermes_hand_community ON dp_hermes_hand (community_thread_id, created_at DESC);
CREATE INDEX IF NOT EXISTS dp_hermes_hand_community_owner ON dp_hermes_hand (owner_user_id, community_thread_id, status);
CREATE INDEX IF NOT EXISTS dp_hermes_hand_community_message ON dp_hermes_hand (community_thread_id, trigger_message_id);

CREATE TABLE IF NOT EXISTS dp_workgroup_message_share (
  id UUID PRIMARY KEY,
  workgroup_id TEXT NOT NULL,
  anchor_message_id TEXT NOT NULL,
  sharer_user_id TEXT NOT NULL,
  recipient_user_id TEXT NOT NULL,
  sendee_role TEXT NOT NULL DEFAULT 'watcher',
  note TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dp_wg_share_workgroup ON dp_workgroup_message_share (workgroup_id, created_at DESC);
CREATE INDEX IF NOT EXISTS dp_wg_share_recipient ON dp_workgroup_message_share (recipient_user_id, workgroup_id, status);

CREATE TABLE IF NOT EXISTS hermes_onboard_session (
  slug TEXT PRIMARY KEY,
  confirmed JSONB NOT NULL DEFAULT '{}'::jsonb,
  consent JSONB NOT NULL DEFAULT '{}'::jsonb,
  briefing JSONB,
  next_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  pinned_move_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  dismissed_move_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  enabled_primitives JSONB,
  claimed_by JSONB,
  community_thread_id TEXT,
  community_thread_title TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hermes_onboard_event (
  id UUID PRIMARY KEY,
  slug TEXT NOT NULL,
  kind TEXT NOT NULL,
  actor JSONB,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hermes_onboard_event_slug ON hermes_onboard_event (slug, created_at DESC);

CREATE TABLE IF NOT EXISTS hermes_on_settings (
  property TEXT PRIMARY KEY,
  default_tab TEXT NOT NULL DEFAULT 'dp',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS hermes_person_pad (
  slug TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  linkedin_url TEXT,
  cv_url TEXT,
  work_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  perspective_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  uploaded_docs JSONB NOT NULL DEFAULT '[]'::jsonb,
  bio_text TEXT,
  profile_paste TEXT,
  selected_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE hermes_person_pad ADD COLUMN IF NOT EXISTS bio_text TEXT;
ALTER TABLE hermes_person_pad ADD COLUMN IF NOT EXISTS profile_paste TEXT;
ALTER TABLE hermes_person_pad ADD COLUMN IF NOT EXISTS selected_sources JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS astra_change_applause (
  workgroup_id TEXT NOT NULL,
  change_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0 AND count <= 10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workgroup_id, change_id, user_id)
);

CREATE INDEX IF NOT EXISTS astra_change_applause_change ON astra_change_applause (workgroup_id, change_id);

CREATE TABLE IF NOT EXISTS astra_change_revocation (
  workgroup_id TEXT NOT NULL,
  change_id TEXT NOT NULL,
  revoked_by TEXT NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workgroup_id, change_id)
);

CREATE INDEX IF NOT EXISTS astra_change_revocation_wg ON astra_change_revocation (workgroup_id);

CREATE TABLE IF NOT EXISTS workgroup_chapter_edit (
  id TEXT PRIMARY KEY,
  workgroup_id TEXT NOT NULL,
  dp_key TEXT NOT NULL,
  astra_release_id TEXT NOT NULL,
  markdown TEXT NOT NULL,
  rationale TEXT,
  author_user_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected', 'revoked')),
  base_markdown TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  revoked_by TEXT,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workgroup_chapter_edit_wg_dp ON workgroup_chapter_edit (workgroup_id, dp_key, created_at);

-- Chapter-edit workflow migrations (pending suggestions + coordinator review)
ALTER TABLE workgroup_chapter_edit ADD COLUMN IF NOT EXISTS base_markdown TEXT;
ALTER TABLE workgroup_chapter_edit ADD COLUMN IF NOT EXISTS reviewed_by TEXT;
ALTER TABLE workgroup_chapter_edit ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

DO $$
DECLARE
  cname text;
BEGIN
  SELECT con.conname INTO cname
  FROM pg_constraint con
  INNER JOIN pg_class rel ON rel.oid = con.conrelid
  WHERE rel.relname = 'workgroup_chapter_edit'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) LIKE '%status%';
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE workgroup_chapter_edit DROP CONSTRAINT %I', cname);
  END IF;
END $$;

ALTER TABLE workgroup_chapter_edit DROP CONSTRAINT IF EXISTS workgroup_chapter_edit_status_check;
ALTER TABLE workgroup_chapter_edit
  ADD CONSTRAINT workgroup_chapter_edit_status_check
  CHECK (status IN ('pending', 'active', 'rejected', 'revoked'));

-- Passage-level patch columns (replace full-chapter snapshots for new suggestions)
ALTER TABLE workgroup_chapter_edit ADD COLUMN IF NOT EXISTS patch_mode TEXT;
ALTER TABLE workgroup_chapter_edit ADD COLUMN IF NOT EXISTS original_text TEXT;
ALTER TABLE workgroup_chapter_edit ADD COLUMN IF NOT EXISTS proposed_text TEXT;
ALTER TABLE workgroup_chapter_edit ADD COLUMN IF NOT EXISTS anchor_hash TEXT;
ALTER TABLE workgroup_chapter_edit ALTER COLUMN markdown DROP NOT NULL;

CREATE TABLE IF NOT EXISTS workgroup_activity_event (
  id TEXT PRIMARY KEY,
  workgroup_id TEXT NOT NULL,
  dp_key TEXT,
  event_type TEXT NOT NULL,
  actor_user_id TEXT,
  actor_name TEXT,
  summary TEXT NOT NULL,
  detail_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workgroup_activity_event_wg ON workgroup_activity_event (workgroup_id, created_at DESC);

CREATE TABLE IF NOT EXISTS workgroup_review_eval (
  id TEXT PRIMARY KEY,
  workgroup_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  vote TEXT NOT NULL CHECK (vote IN ('yes', 'no')),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workgroup_id, item_key, user_id)
);

CREATE INDEX IF NOT EXISTS workgroup_review_eval_item
  ON workgroup_review_eval (workgroup_id, item_key, updated_at DESC);

-- AI style checks of patches/inserts (src/lib/style-check.server.ts): one row per
-- check, kept for auditing model quality.
CREATE TABLE IF NOT EXISTS dp_style_check (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL CHECK (source IN ('composer', 'review')),
  workgroup_id TEXT,
  dp_id TEXT,
  item_key TEXT,
  canopi_user_id TEXT,
  input_hash TEXT NOT NULL,
  cached_from TEXT,
  mode TEXT NOT NULL,
  original_text TEXT NOT NULL,
  proposed_text TEXT NOT NULL,
  rationale TEXT,
  guide_version TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  provider TEXT,
  model TEXT,
  latency_ms INTEGER,
  prompt_tokens INTEGER,
  completion_tokens INTEGER,
  raw_response TEXT,
  result_json JSONB,
  error TEXT,
  outcome TEXT CHECK (outcome IN ('applied', 'edited', 'ignored')),
  outcome_at TIMESTAMPTZ,
  helpful BOOLEAN,
  rated_by TEXT,
  rating_comment TEXT,
  rated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS dp_style_check_hash ON dp_style_check (input_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS dp_style_check_created ON dp_style_check (created_at DESC);

-- Open comments -> proposals (src/lib/review-comments.server.ts): the decision on each comment.
CREATE TABLE IF NOT EXISTS dp_comment_triage (
  workgroup_id TEXT NOT NULL,
  comment_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'proposed', 'asked', 'dismissed')),
  note TEXT,
  actor_user_id TEXT,
  actor_name TEXT,
  proposal_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workgroup_id, comment_key)
);

-- Every AI draft of a proposal from a comment, and the text actually filed (audit).
CREATE TABLE IF NOT EXISTS dp_comment_draft (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  workgroup_id TEXT NOT NULL,
  dp_id TEXT,
  comment_key TEXT NOT NULL,
  actor_user_id TEXT,
  passage TEXT NOT NULL,
  comment_text TEXT NOT NULL,
  guide_version TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  provider TEXT,
  model TEXT,
  latency_ms INTEGER,
  prompt_tokens INTEGER,
  completion_tokens INTEGER,
  raw_response TEXT,
  result_json JSONB,
  error TEXT,
  filed_text TEXT,
  filed_mode TEXT,
  proposal_id TEXT,
  filed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS dp_comment_draft_created ON dp_comment_draft (created_at DESC);

-- Ask Deepi on a Review proposal (src/lib/review-ask.server.ts): each question and answer, private
-- to the person who asked. Also the per-person daily limit.
CREATE TABLE IF NOT EXISTS dp_review_ask (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  workgroup_id TEXT NOT NULL,
  dp_id TEXT,
  item_key TEXT NOT NULL,
  proposal_id TEXT,
  user_id TEXT NOT NULL,
  user_name TEXT,
  question TEXT NOT NULL,
  answer TEXT,
  model TEXT,
  latency_ms INTEGER,
  input_tokens INTEGER,
  cache_read_tokens INTEGER,
  output_tokens INTEGER,
  error TEXT
);

CREATE INDEX IF NOT EXISTS dp_review_ask_thread ON dp_review_ask (workgroup_id, item_key, user_id, created_at);
CREATE INDEX IF NOT EXISTS dp_review_ask_user_day ON dp_review_ask (user_id, created_at DESC);

-- Claude's evaluation of where a pending proposal is anchored (src/lib/anchor-eval.server.ts).
-- input_hash covers the anchor and text, so a revised proposal is not shown a stale flag.
CREATE TABLE IF NOT EXISTS dp_anchor_eval (
  proposal_id TEXT PRIMARY KEY,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  workgroup_id TEXT NOT NULL,
  dp_id TEXT,
  draft_ref TEXT,
  input_hash TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  model TEXT,
  verdict TEXT CHECK (verdict IN ('best', 'better_elsewhere')),
  confidence TEXT,
  reason TEXT,
  suggested_passage TEXT,
  suggested_mode TEXT CHECK (suggested_mode IN ('insert', 'insert_after')),
  latency_ms INTEGER,
  input_tokens INTEGER,
  cache_read_tokens INTEGER,
  cache_write_tokens INTEGER,
  output_tokens INTEGER,
  raw_response TEXT,
  error TEXT,
  dismissed_by TEXT,
  dismissed_at TIMESTAMPTZ
);

-- Unanchored proposals (passage rewritten since they were filed) get a re-anchor suggestion ('better_elsewhere',
-- possibly as a replace) or 'covered' when the current chapter already says what they add.
ALTER TABLE dp_anchor_eval DROP CONSTRAINT IF EXISTS dp_anchor_eval_verdict_check;
ALTER TABLE dp_anchor_eval
  ADD CONSTRAINT dp_anchor_eval_verdict_check CHECK (verdict IN ('best', 'better_elsewhere', 'covered'));
ALTER TABLE dp_anchor_eval DROP CONSTRAINT IF EXISTS dp_anchor_eval_suggested_mode_check;
ALTER TABLE dp_anchor_eval
  ADD CONSTRAINT dp_anchor_eval_suggested_mode_check CHECK (suggested_mode IN ('replace', 'insert', 'insert_after'));
ALTER TABLE dp_anchor_eval ADD COLUMN IF NOT EXISTS lost BOOLEAN NOT NULL DEFAULT false;

-- Claude's last check of a working revision before it is published (src/lib/prepublish-check.server.ts).
-- decisions: {"<edit index>": {"status": "accepted" | "skipped", "by": "...", "at": "..."}}.
-- Steering committee notes: a private chat on /steering (src/lib/steering-notes.server.ts).
-- ml_number is the document a note was written from (null on the overview). Soft-delete only.
CREATE TABLE IF NOT EXISTS dp_steering_note (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id TEXT NOT NULL,
  user_name TEXT,
  ml_number TEXT,
  body TEXT NOT NULL,
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS dp_steering_note_recent ON dp_steering_note (created_at DESC);

CREATE TABLE IF NOT EXISTS dp_prepublish_check (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  workgroup_id TEXT NOT NULL,
  dp_id TEXT,
  draft_ref TEXT NOT NULL,
  revision_number TEXT,
  working_hash TEXT NOT NULL,
  created_by TEXT,
  model TEXT,
  latency_ms INTEGER,
  input_tokens INTEGER,
  output_tokens INTEGER,
  raw_response TEXT,
  result_json JSONB,
  decisions JSONB NOT NULL DEFAULT '{}'::jsonb,
  error TEXT
);

CREATE INDEX IF NOT EXISTS dp_prepublish_check_wg ON dp_prepublish_check (workgroup_id, created_at DESC);

-- Proposed edits to a listing on themetalayer.org/participants/<slug>/ (src/lib/participant-edits.ts). The static page
-- posts the listing as shown and as proposed; a site admin reviews them. address_key is a hash, never the address.
CREATE TABLE IF NOT EXISTS mli_participant_edit (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  slug TEXT NOT NULL,
  kind TEXT NOT NULL,
  current_listing JSONB NOT NULL,
  proposed_listing JSONB NOT NULL,
  photo_note TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  origin TEXT,
  address_key TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS mli_participant_edit_recent ON mli_participant_edit (created_at DESC);

-- Session phase state set by the host from /admin -> Sessions (src/lib/sessions/session-state-core.ts): opening the
-- review, recording the decision, implementation. Append-only; the latest row of each kind counts.
CREATE TABLE IF NOT EXISTS dp_session_state_event (
  id TEXT PRIMARY KEY,
  session_slug TEXT NOT NULL,
  action TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL,
  by_name TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  created_by TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS dp_session_state_event_slug ON dp_session_state_event (session_slug, created_at);

-- Planned subjects for upcoming community sessions (/admin -> Events -> Session plan). date NULL = an idea not yet
-- given a date. status: idea | proposed | confirmed. Seeded from src/data/session-plan.json when empty.
CREATE TABLE IF NOT EXISTS dp_session_plan (
  id TEXT PRIMARY KEY,
  date TEXT UNIQUE,
  subject TEXT NOT NULL,
  status TEXT NOT NULL,
  source TEXT NOT NULL,
  notes TEXT,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- Run events of declarative workflows (src/data/workflows/*.json): one row per thing a job did (or failed to do) for
-- one cycle, posted to /api/internal/workflow-event. The admin cycle page (/admin/cycle/<date>) compares them with what
-- the workflow expects. Append-only; the same event posted twice is kept once.
CREATE TABLE IF NOT EXISTS dp_workflow_event (
  id BIGSERIAL PRIMARY KEY,
  workflow TEXT NOT NULL,
  cycle TEXT NOT NULL,
  step TEXT NOT NULL,
  status TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL,
  detail TEXT,
  source TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (workflow, cycle, step, status, at, source)
);
CREATE INDEX IF NOT EXISTS dp_workflow_event_cycle_idx ON dp_workflow_event (workflow, cycle);

-- The meeting video of a community session (YouTube), set by box2 after it uploads the recording, or from /admin.
-- The session page shows it at the top from the end of the meeting until community verification closes.
CREATE TABLE IF NOT EXISTS dp_session_video (
  slug TEXT PRIMARY KEY,
  youtube_id TEXT NOT NULL,
  title TEXT,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- Member introductions (/people). The seed is src/data/introductions.json; a row here replaces the seed entry with the
-- same slug (a correction, a hidden entry, an added update) or adds a person (box2's session-intros job).
CREATE TABLE IF NOT EXISTS dp_intro_entry (
  slug TEXT PRIMARY KEY,
  entry JSONB NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- Requests from /people to correct or remove an introduction. contact is never shown on the page.
CREATE TABLE IF NOT EXISTS dp_intro_request (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  slug TEXT NOT NULL,
  kind TEXT NOT NULL,
  proposed TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL DEFAULT '',
  address_key TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS dp_intro_request_recent ON dp_intro_request (created_at DESC);

-- A request is confirmed by a link mailed to the person's own registered address (never shown on the page).
ALTER TABLE dp_intro_request ADD COLUMN IF NOT EXISTS token_hash TEXT;
ALTER TABLE dp_intro_request ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ;
ALTER TABLE dp_intro_request ADD COLUMN IF NOT EXISTS confirm_sent_at TIMESTAMPTZ;

-- "For newcomers" notes on /people, added by box2 after each session (seed: src/data/newcomer-notes.json).
CREATE TABLE IF NOT EXISTS dp_newcomer_note (
  id TEXT PRIMARY KEY,
  note JSONB NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- Who came to each session (counted from who spoke in its transcript), for "Who comes" on /people. Seed: src/data/session-attendance.json.
CREATE TABLE IF NOT EXISTS dp_session_attendance (
  session TEXT PRIMARY KEY,
  names JSONB NOT NULL,
  source TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- The address a person registered for a session with (Zoom or Luma), used only to confirm their own requests.
CREATE TABLE IF NOT EXISTS dp_intro_contact (
  slug TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  source TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- Projects registered on /builders. Shown there once status is 'approved'. contact is never shown on the page.
CREATE TABLE IF NOT EXISTS dp_builder_project (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  name TEXT NOT NULL,
  summary TEXT NOT NULL,
  dps JSONB NOT NULL,
  builder TEXT NOT NULL DEFAULT '',
  repo_url TEXT NOT NULL DEFAULT '',
  link_url TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL DEFAULT '',
  address_key TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS dp_builder_project_recent ON dp_builder_project (created_at DESC);

-- Contributor pages (/p/<slug>, src/lib/contributors-core.ts). Names and credits come from src/data/contributors.json.
-- published is what the page shows; draft is private to the person until they publish it. contact_email (never shown)
-- lets somebody who signs in with that address take their page without a review.
CREATE TABLE IF NOT EXISTS dp_contributor_profile (
  slug TEXT PRIMARY KEY,
  published JSONB,
  draft JSONB,
  draft_source TEXT,
  hidden BOOLEAN NOT NULL DEFAULT false,
  contact_email TEXT,
  owner_id TEXT,
  owner_canopi_id TEXT,
  owner_canopi_handle TEXT,
  owner_via TEXT,
  owned_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- state: public (on the page) or draft (only the person sees it, until they say yes). JPEG, metadata removed.
CREATE TABLE IF NOT EXISTS dp_contributor_photo (
  slug TEXT NOT NULL,
  state TEXT NOT NULL,
  image BYTEA NOT NULL,
  source TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (slug, state)
);

-- "This is me" from an account we cannot match to the credits by ourselves. Reviewed in /admin -> Contributors.
CREATE TABLE IF NOT EXISTS dp_contributor_claim (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  slug TEXT NOT NULL,
  account_id TEXT NOT NULL,
  account JSONB NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS dp_contributor_claim_open ON dp_contributor_claim (slug, account_id) WHERE status = 'new';
`;

let pool: pg.Pool | null = null;
let schemaReady: Promise<void> | null = null;

export function dpDatabaseUrl(): string | null {
  const url =
    process.env.DP_DATABASE_URL?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    '';
  return url || null;
}

export function isDpDatabaseConfigured(): boolean {
  return Boolean(dpDatabaseUrl());
}

export function getDpPool(): pg.Pool | null {
  const connectionString = dpDatabaseUrl();
  if (!connectionString) return null;
  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 10,
      connectionTimeoutMillis: 8000,
    });
  }
  return pool;
}

export async function ensureDpSchema(): Promise<pg.Pool | null> {
  const p = getDpPool();
  if (!p) return null;
  if (!schemaReady) {
    schemaReady = p.query(SCHEMA_SQL).then(() => undefined);
  }
  await schemaReady;
  return p;
}

export async function closeDpPool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    schemaReady = null;
  }
}
