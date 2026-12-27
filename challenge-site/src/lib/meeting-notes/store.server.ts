import 'server-only';
import { createHash, randomBytes, randomUUID } from 'crypto';
import type pg from 'pg';
import { readSession } from '@/lib/auth-session';
import { DP_ROUNDUP_EVENTS } from '@/lib/dp-roundups';
import planSeed from '@/data/session-plan.json';
import { getDpPool } from '@/lib/dp-db';
import { clientIpFromHeaders } from '@/lib/ack-request';
import { allowHit } from '@/lib/listening/rate-limit.server';
import { isAdminEmail } from '@/lib/onchainAdminAuth';
import { isEmailOptedOut } from '@/lib/dp-broadcast-preferences-store';
import { publicBase, sendPadEmail } from '@/lib/pads/pad-email.server';
import { fetchGovHubUserEmails, isGovHubUserId } from '@/lib/dp-govhub-user';
import { fetchCanopiUserEmail } from '@/lib/dp-canopi-user';
import { councilSeats, primeCouncilSeats } from '@/lib/pad-votes/govhub.server';
import { nextNoteTarget, NOTE_LIMITS, notesPageHref, notesView, type NoteDeps, type NoteRow, type NotesView, type NoteTarget, type ReplyRow } from '@/lib/meeting-notes/core';
import { MEETING_NOTES_SCHEMA_SQL } from '@/lib/meeting-notes/schema';

const iso = (v: unknown): string | null => (v == null ? null : v instanceof Date ? v.toISOString() : String(v));

/** "-08:00" or "-07:00": Los Angeles' offset at noon on that date. */
function pacificOffset(date: string): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', timeZoneName: 'shortOffset' })
    .formatToParts(new Date(`${date}T20:00:00Z`))
    .find((p) => p.type === 'timeZoneName')?.value;
  const m = /GMT([+-])(\d+)/.exec(part || '');
  return m ? `${m[1]}${m[2].padStart(2, '0')}:00` : '-08:00';
}

/**
 * Every session a note can go to: the community sessions on the schedule, plus planned dates in the session plan
 * that have no Luma event or page yet (the weekly 10:00 to 11:30 a.m. Pacific slot), so people can write to next
 * Monday's meeting as soon as this one ends.
 */
export function noteTargets(): NoteTarget[] {
  const events = DP_ROUNDUP_EVENTS.filter((e) => e.kind === 'gathering').map((e) => ({
    date: e.date,
    title: e.meetingTitle || e.title,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    href: e.pageHref ?? `/roundups/${e.date}`,
  }));
  const known = new Set(events.map((e) => e.date));
  const planned = ((planSeed as { sessions?: { date: string; subject?: string; status?: string }[] }).sessions ?? [])
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && !known.has(r.date) && r.status !== 'idea')
    .map((r) => {
      const off = pacificOffset(r.date);
      return {
        date: r.date,
        title: r.status === 'confirmed' && r.subject ? r.subject : 'DP listening session',
        startsAt: `${r.date}T10:00:00${off}`,
        endsAt: `${r.date}T11:30:00${off}`,
        href: '/send-a-note',
      };
    });
  return [...events, ...planned];
}

let schemaReady: Promise<void> | null = null;
async function pool(): Promise<pg.Pool> {
  const p = getDpPool();
  if (!p) throw new Error('DP database is not configured');
  if (!schemaReady) {
    schemaReady = p.query(MEETING_NOTES_SCHEMA_SQL).then(() => undefined);
    schemaReady.catch(() => {
      schemaReady = null;
    });
  }
  await schemaReady;
  return p;
}

async function rows(date: string): Promise<NoteRow[]> {
  const p = getDpPool();
  if (!p) return [];
  const exists = await p.query(`SELECT to_regclass('public.dp_meeting_note') IS NOT NULL AS ok`);
  if (!exists.rows[0]?.ok) return [];
  const r = await p.query(
    `SELECT id, session_date, name, body, mode, user_id, created_at, removed_at, hidden_at, hidden_by_name, hidden_reason, done_at, done_by_name
       FROM dp_meeting_note WHERE session_date = $1 ORDER BY created_at`,
    [date],
  );
  return r.rows.map((x) => ({
    id: String(x.id),
    session_date: String(x.session_date),
    name: x.name == null ? null : String(x.name),
    body: String(x.body),
    mode: x.mode === 'chat' ? 'chat' : 'read',
    user_id: x.user_id == null ? null : String(x.user_id),
    created_at: iso(x.created_at) || '',
    removed_at: iso(x.removed_at),
    hidden_at: iso(x.hidden_at),
    hidden_by_name: x.hidden_by_name == null ? null : String(x.hidden_by_name),
    hidden_reason: x.hidden_reason == null ? null : String(x.hidden_reason),
    done_at: iso(x.done_at),
    done_by_name: x.done_by_name == null ? null : String(x.done_by_name),
  }));
}

async function replyRows(date: string): Promise<ReplyRow[]> {
  const p = getDpPool();
  if (!p) return [];
  const exists = await p.query(`SELECT to_regclass('public.dp_meeting_note_reply') IS NOT NULL AS ok`);
  if (!exists.rows[0]?.ok) return [];
  const r = await p.query(
    `SELECT id, note_id, name, body, user_id, created_at, removed_at, hidden_at, hidden_by_name, hidden_reason
       FROM dp_meeting_note_reply WHERE session_date = $1 ORDER BY created_at`,
    [date],
  );
  return r.rows.map((x) => ({
    id: String(x.id),
    note_id: String(x.note_id),
    name: x.name == null ? null : String(x.name),
    body: String(x.body),
    user_id: x.user_id == null ? null : String(x.user_id),
    created_at: iso(x.created_at) || '',
    removed_at: iso(x.removed_at),
    hidden_at: iso(x.hidden_at),
    hidden_by_name: x.hidden_by_name == null ? null : String(x.hidden_by_name),
    hidden_reason: x.hidden_reason == null ? null : String(x.hidden_reason),
  }));
}

const UUID_RE = /^[0-9a-f-]{36}$/i;
/** The target session has not ended, on the database clock ($1 is its endsAt). */
const OPEN = `now() < $1::timestamptz`;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

const add: NoteDeps['add'] = async (s, n) => {
  const db = await pool();
  const id = randomUUID();
  const token = randomBytes(24).toString('hex');
  const r = await db.query(
    `INSERT INTO dp_meeting_note (id, session_date, name, body, mode, user_id, address_key, fingerprint, remove_token_hash, notify_email, notify_token)
     SELECT $2, $3, $4, $5, $6, $7, $8, $9, $10, $12, $13 WHERE ${OPEN}
       AND (SELECT count(*) FROM dp_meeting_note WHERE session_date = $3 AND removed_at IS NULL) < $11
       AND NOT EXISTS (SELECT 1 FROM dp_meeting_note WHERE session_date = $3 AND fingerprint = $9 AND removed_at IS NULL)`,
    [s.endsAt, id, s.date, n.name, n.text, n.mode, n.userId, n.addressKey, n.fingerprint, sha(token), NOTE_LIMITS.perSession,
      n.notifyEmail, n.notifyEmail ? randomBytes(24).toString('hex') : null],
  );
  if (r.rowCount) return { ok: true, id, removeToken: token };
  const why = await db.query(
    `SELECT ${OPEN} AS open,
            EXISTS (SELECT 1 FROM dp_meeting_note WHERE session_date = $2 AND fingerprint = $3 AND removed_at IS NULL) AS dup`,
    [s.endsAt, s.date, n.fingerprint],
  );
  if (!why.rows[0]?.open) return { ok: false, code: 'closed' };
  return { ok: false, code: why.rows[0]?.dup ? 'duplicate' : 'full' };
};

async function target(db: pg.Pool, s: NoteTarget, id: string) {
  if (!UUID_RE.test(id)) return null;
  const r = await db.query(
    `SELECT remove_token_hash, removed_at, hidden_at, done_at FROM dp_meeting_note WHERE id = $1 AND session_date = $2`,
    [id, s.date],
  );
  return r.rows[0] ?? null;
}

const remove: NoteDeps['remove'] = async (s, id, token) => {
  const db = await pool();
  const row = await target(db, s, id);
  if (!row || row.removed_at) return { ok: false, code: 'not_found' };
  if (String(row.remove_token_hash) !== sha(token)) return { ok: false, code: 'bad_token' };
  const r = await db.query(`UPDATE dp_meeting_note SET removed_at = now() WHERE id = $2 AND removed_at IS NULL AND ${OPEN}`, [s.endsAt, id]);
  return r.rowCount ? { ok: true } : { ok: false, code: 'closed' };
};

const markDone: NoteDeps['markDone'] = async (s, h, id, on) => {
  const db = await pool();
  const row = await target(db, s, id);
  if (!row || row.removed_at) return { ok: false, code: 'not_found' };
  if (Boolean(row.done_at) === on) return { ok: false, code: 'already' };
  // Ticking a note off is allowed after the meeting too, so the record can be completed.
  await db.query(`UPDATE dp_meeting_note SET done_at = ${on ? 'now()' : 'NULL'}, done_by_name = $2 WHERE id = $1`, [id, on ? h.name : null]);
  return { ok: true };
};

const hide: NoteDeps['hide'] = async (s, h, id, reason) => {
  const db = await pool();
  const row = await target(db, s, id);
  if (!row || row.removed_at) return { ok: false, code: 'not_found' };
  if (row.hidden_at) return { ok: false, code: 'already' };
  await db.query(
    `UPDATE dp_meeting_note SET hidden_at = now(), hidden_by_user_id = $2, hidden_by_name = $3, hidden_reason = $4 WHERE id = $1 AND hidden_at IS NULL`,
    [id, h.userId, h.name, reason],
  );
  return { ok: true };
};

const addReply: NoteDeps['addReply'] = async (s, noteId, n) => {
  const db = await pool();
  const note = await target(db, s, noteId);
  if (!note) return { ok: false, code: 'not_found' };
  if (note.removed_at || note.hidden_at) return { ok: false, code: 'note_gone' };
  const id = randomUUID();
  const token = randomBytes(24).toString('hex');
  const r = await db.query(
    `INSERT INTO dp_meeting_note_reply (id, note_id, session_date, name, body, user_id, address_key, fingerprint, remove_token_hash)
     SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9
      WHERE (SELECT count(*) FROM dp_meeting_note_reply WHERE note_id = $2 AND removed_at IS NULL) < $10
        AND NOT EXISTS (SELECT 1 FROM dp_meeting_note_reply WHERE note_id = $2 AND fingerprint = $8 AND removed_at IS NULL)`,
    [id, noteId, s.date, n.name, n.text, n.userId, n.addressKey, n.fingerprint, sha(token), NOTE_LIMITS.repliesPerNote],
  );
  if (r.rowCount) return { ok: true, id, removeToken: token };
  const dup = await db.query(
    `SELECT EXISTS (SELECT 1 FROM dp_meeting_note_reply WHERE note_id = $1 AND fingerprint = $2 AND removed_at IS NULL) AS dup`,
    [noteId, n.fingerprint],
  );
  return { ok: false, code: dup.rows[0]?.dup ? 'duplicate' : 'full' };
};

async function replyTarget(db: pg.Pool, s: NoteTarget, id: string) {
  if (!UUID_RE.test(id)) return null;
  const r = await db.query(
    `SELECT remove_token_hash, removed_at, hidden_at FROM dp_meeting_note_reply WHERE id = $1 AND session_date = $2`,
    [id, s.date],
  );
  return r.rows[0] ?? null;
}

const removeReply: NoteDeps['removeReply'] = async (s, id, token) => {
  const db = await pool();
  const row = await replyTarget(db, s, id);
  if (!row || row.removed_at) return { ok: false, code: 'not_found' };
  if (String(row.remove_token_hash) !== sha(token)) return { ok: false, code: 'bad_token' };
  await db.query(`UPDATE dp_meeting_note_reply SET removed_at = now() WHERE id = $1 AND removed_at IS NULL`, [id]);
  return { ok: true };
};

const hideReply: NoteDeps['hideReply'] = async (s, h, id, reason) => {
  const db = await pool();
  const row = await replyTarget(db, s, id);
  if (!row || row.removed_at) return { ok: false, code: 'not_found' };
  if (row.hidden_at) return { ok: false, code: 'already' };
  await db.query(
    `UPDATE dp_meeting_note_reply SET hidden_at = now(), hidden_by_user_id = $2, hidden_by_name = $3, hidden_reason = $4 WHERE id = $1 AND hidden_at IS NULL`,
    [id, h.userId, h.name, reason],
  );
  return { ok: true };
};

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

/** A signed-in sender's account email (Gov Hub id first, then Canopi), or null. */
async function accountEmail(userId: string): Promise<string | null> {
  if (isGovHubUserId(userId)) {
    const m = await fetchGovHubUserEmails([userId]).catch(() => new Map<string, string>());
    const e = m.get(userId);
    if (e) return e;
  }
  return fetchCanopiUserEmail(userId).catch(() => null);
}

/**
 * Email a new reply to the note's sender: the address they left, else (signed-in senders, Daveed 20 Dec 2026) their
 * account email. Skipped after the note's stop link, for DP opt-outs, and past the daily cap.
 */
const notifyReply: NonNullable<NoteDeps['notifyReply']> = async (s, noteId, reply) => {
  const db = await pool();
  const r = await db.query(
    `SELECT body, notify_email, notify_token, notify_off, user_id, removed_at, hidden_at FROM dp_meeting_note WHERE id = $1 AND session_date = $2`,
    [noteId, s.date],
  );
  const note = r.rows[0];
  if (!note || note.notify_off || note.removed_at || note.hidden_at) return;
  const to = note.notify_email ? String(note.notify_email) : note.user_id ? await accountEmail(String(note.user_id)) : null;
  if (!to) return;
  if (await isEmailOptedOut(to)) return;
  if (!note.notify_token) {
    note.notify_token = randomBytes(24).toString('hex');
    await db.query(`UPDATE dp_meeting_note SET notify_token = $2 WHERE id = $1 AND notify_token IS NULL`, [noteId, note.notify_token]);
    const t = await db.query(`SELECT notify_token FROM dp_meeting_note WHERE id = $1`, [noteId]);
    note.notify_token = t.rows[0]?.notify_token ?? note.notify_token;
  }
  if (!allowHit(`meeting-notes-reply-email:${noteId}`, NOTE_LIMITS.replyEmailsPerNotePerDay, 86_400_000)) return;
  const base = publicBase();
  const path = notesPageHref(noteTargets(), s);
  const page = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const stop = `${base}/api/sessions/notes/stop-emails?t=${encodeURIComponent(String(note.notify_token))}`;
  const who = reply.name ?? 'Someone';
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${s.date}T12:00:00Z`));
  const yours = String(note.body).length > 300 ? `${String(note.body).slice(0, 297)}...` : String(note.body);
  const text = `${who} replied to the note you sent to the ${day} Desirable Properties session.\n\n"${reply.text}"\n\nYour note: "${yours}"\n\nRead the thread and reply: ${page}\n\nStop emails about this note: ${stop}\n`;
  const html = `<div style="color:#000000;font-family:sans-serif;line-height:1.5">
<p>${esc(who)} replied to the note you sent to the ${esc(day)} Desirable Properties session.</p>
<blockquote style="border-left:3px solid #8b5cf6;margin:0;padding:4px 12px;white-space:pre-line">${esc(reply.text)}</blockquote>
<p style="color:#555">Your note: &ldquo;${esc(yours)}&rdquo;</p>
<p><a href="${esc(page)}">Read the thread and reply</a></p>
<p style="font-size:12px;color:#777"><a href="${esc(stop)}">Stop emails about this note</a></p>
</div>`;
  const sent = await sendPadEmail({ to, subject: `${who} replied to your note to the ${day} session`, html, text, unsubscribeUrl: stop, kind: 'meeting_note_reply' });
  if (!sent.ok) console.warn(`meeting-notes: reply email to note ${noteId} failed: ${sent.error}`);
};

/** The stop link in a reply email: forget the address. True when a note matched. */
export async function stopReplyEmails(token: string): Promise<boolean> {
  if (!/^[0-9a-f]{48}$/.test(token)) return false;
  const db = await pool();
  const r = await db.query(`UPDATE dp_meeting_note SET notify_email = NULL, notify_off = true WHERE notify_token = $1`, [token]);
  return Boolean(r.rowCount);
}

const SALT = () => process.env.AUTH_SESSION_SECRET || process.env.HERMES_SESSION_SECRET || 'dp-meeting-notes';

export const noteDeps: NoteDeps = {
  readSession: async () => {
    const s = await readSession();
    return s && s.userId ? { userId: s.userId, displayName: s.displayName, email: s.email ?? null } : null;
  },
  targets: noteTargets,
  hostFor: (v) => {
    const seat = councilSeats().find((m) => m.userId === v.userId);
    if (seat) return seat;
    if (v.email && isAdminEmail(v.email)) return { userId: v.userId, name: v.displayName || 'Host' };
    return null;
  },
  rows,
  replyRows,
  add,
  remove,
  addReply,
  notifyReply,
  removeReply,
  hideReply,
  markDone,
  hide,
  allowHit: (key, max, windowMs) => allowHit(key, max, windowMs),
  addressKey: (request) => sha(`${SALT()}|${clientIpFromHeaders(request.headers) || 'unknown'}`).slice(0, 32),
  log: (msg) => console.warn(msg),
};

/** The deps for this request, with the council seats (who may tick and hide notes) loaded first. */
export async function activeNoteDeps(): Promise<NoteDeps> {
  await primeCouncilSeats().catch(() => []);
  return noteDeps;
}

/** The session people can send a note to now (the earliest one not yet ended), or null. */
export function upcomingNoteTarget(now = new Date()): NoteTarget | null {
  return nextNoteTarget(noteTargets(), now);
}

/** For server pages: the view for one session date, or null. Database errors show an empty list. */
export async function readNotesView(date: string): Promise<NotesView | null> {
  const session = noteTargets().find((s) => s.date === date);
  if (!session) return null;
  const deps = await activeNoteDeps();
  const viewer = await deps.readSession().catch(() => null);
  return notesView(session, { ...deps, rows: (d) => deps.rows(d).catch(() => []), replyRows: (d) => deps.replyRows(d).catch(() => []) }, viewer);
}
