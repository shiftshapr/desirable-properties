import 'server-only';
import { ensureDpSchema } from '@/lib/dp-db';
import { ensureEmailUnsubscribeToken, lookupUnsubscribeToken } from '@/lib/dp-broadcast-preferences-store';
import { decodeOptOutToken } from '@/lib/pads/pad-invite-token';
import { padInviteSecret } from '@/lib/pads/pad-invite.server';
import { getGovHubProxyBaseUrl } from '@/lib/web3auth-config';
import {
  applyMailPrefChange,
  defaultPreference,
  isMailLevel,
  isMailReason,
  normalizeMailEmail,
  type MailPrefChange,
  type MailPreference,
} from './mail-prefs-core';

/**
 * dp_mail_preference: the DP mailing-list preferences page, its one-click leave link and every DP sender read and
 * write here. A token is either a dp_broadcast_unsubscribe / dp_broadcast_preference token (box2 jobs and site
 * broadcasts make these) or a pad-invite opt-out token (the address encrypted with this server's secret). Both are
 * unguessable, so the page works without sign-in.
 */

function iso(v: unknown): string | null {
  if (!v) return null;
  const d = new Date(String(v));
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

function rowToPref(row: Record<string, unknown>): MailPreference {
  const email = String(row.email);
  return {
    ...defaultPreference(email),
    level: isMailLevel(row.level) ? row.level : 'reminders',
    coeditor: row.coeditor !== false,
    bookClub: row.book_club !== false,
    pausedUntil: iso(row.paused_until),
    leftAt: iso(row.left_at),
    reason: isMailReason(row.reason) ? row.reason : null,
    updatedAt: iso(row.updated_at),
  };
}

async function resolveGovHubToken(token: string): Promise<string | null> {
  const secret = String(process.env.METAWEB_GOVHUB_INTERNAL_SECRET || '').trim();
  if (!secret) return null;
  try {
    const res = await fetch(`${getGovHubProxyBaseUrl()}/api/internal/dp-mail-prefs/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Metaweb-Govhub-Secret': secret },
      body: JSON.stringify({ token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const j = (await res.json().catch(() => null)) as { email?: string } | null;
    return normalizeMailEmail(j?.email);
  } catch {
    return null;
  }
}

/** The address a preferences token stands for, or null. */
export async function emailForMailPrefToken(token: string): Promise<string | null> {
  const t = String(token || '').trim();
  if (!t || t.length > 600) return null;
  // Links in Gov Hub's co-editor and pad emails carry a Gov Hub-signed token; Gov Hub says whose it is.
  if (t.startsWith('g.')) return resolveGovHubToken(t);
  try {
    const found = await lookupUnsubscribeToken(t);
    const e = normalizeMailEmail(found?.email);
    if (e) return e;
  } catch {
    // fall through to the encrypted form
  }
  const secret = padInviteSecret();
  return secret ? normalizeMailEmail(decodeOptOutToken(t, secret)) : null;
}

export async function getMailPreference(email: string): Promise<MailPreference | null> {
  const e = normalizeMailEmail(email);
  if (!e) return null;
  const pool = await ensureDpSchema();
  if (!pool) throw new Error('database_unavailable');
  const res = await pool.query('SELECT * FROM dp_mail_preference WHERE email = $1', [e]);
  return res.rows[0] ? rowToPref(res.rows[0]) : defaultPreference(e);
}

/** Preferences for many addresses at once (senders). Addresses with no row get the defaults. */
export async function getMailPreferences(emails: string[]): Promise<Map<string, MailPreference>> {
  const list = [...new Set(emails.map(normalizeMailEmail).filter((e): e is string => Boolean(e)))];
  const out = new Map<string, MailPreference>();
  if (!list.length) return out;
  const pool = await ensureDpSchema();
  if (!pool) throw new Error('database_unavailable');
  const res = await pool.query('SELECT * FROM dp_mail_preference WHERE email = ANY($1::text[])', [list]);
  for (const row of res.rows) out.set(String(row.email), rowToPref(row));
  for (const e of list) if (!out.has(e)) out.set(e, defaultPreference(e));
  return out;
}

export async function changeMailPreference(email: string, change: MailPrefChange, source: string) {
  const current = await getMailPreference(email);
  if (!current) return { ok: false as const, error: 'invalid_email' };
  const applied = applyMailPrefChange(current, change);
  if (!applied.ok) return applied;
  const p = applied.pref;
  const pool = await ensureDpSchema();
  if (!pool) return { ok: false as const, error: 'database_unavailable' };
  await pool.query(
    `INSERT INTO dp_mail_preference (email, level, coeditor, book_club, paused_until, left_at, reason, history, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, jsonb_build_array($8::jsonb), now())
     ON CONFLICT (email) DO UPDATE SET
       level = EXCLUDED.level, coeditor = EXCLUDED.coeditor, book_club = EXCLUDED.book_club,
       paused_until = EXCLUDED.paused_until, left_at = EXCLUDED.left_at, reason = EXCLUDED.reason,
       history = dp_mail_preference.history || EXCLUDED.history, updated_at = now()`,
    [p.email, p.level, p.coeditor, p.bookClub, p.pausedUntil, p.leftAt, p.reason, JSON.stringify({ ...applied.event, source })],
  );
  const synced = await syncCoeditorToGovHub(p);
  if (synced) await pool.query('UPDATE dp_mail_preference SET govhub_synced_at = now() WHERE email = $1', [p.email]);
  return { ok: true as const, preference: p, govhubSynced: synced };
}

/**
 * Gov Hub sends the co-editor notices, so it keeps its own copy of the co-editor toggle (and leave/pause).
 * Best effort: a failed sync is left for the next change, and govhub_synced_at stays behind updated_at so it shows.
 */
export async function syncCoeditorToGovHub(p: MailPreference): Promise<boolean> {
  const secret = String(process.env.METAWEB_GOVHUB_INTERNAL_SECRET || '').trim();
  if (!secret) return false;
  try {
    const res = await fetch(`${getGovHubProxyBaseUrl()}/api/internal/dp-mail-prefs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Metaweb-Govhub-Secret': secret },
      body: JSON.stringify({
        email: p.email,
        coeditor: p.coeditor,
        paused_until: p.pausedUntil,
        left_at: p.leftAt,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** A preferences token for an address (reuses its unsubscribe token when it has one). */
export async function mailPrefTokenFor(email: string, userId?: string | null): Promise<string | null> {
  const got = await ensureEmailUnsubscribeToken(email, userId);
  return got.ok ? got.token : null;
}
