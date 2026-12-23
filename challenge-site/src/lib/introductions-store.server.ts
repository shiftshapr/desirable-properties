import 'server-only';
import crypto from 'crypto';
import seedFile from '@/data/introductions.json';
import newcomerFile from '@/data/newcomer-notes.json';
import attendanceFile from '@/data/session-attendance.json';
import { dropHiddenNames } from '@/lib/hidden-names';
import { ensureDpSchema } from '@/lib/dp-db';
import { publicBase, resendConfigured, sendPadEmail } from '@/lib/pads/pad-email.server';
import {
  INTRO_REQUEST_STATUSES,
  applyConfirmedRequest,
  mergeAttendance,
  mergeNewcomerNotes,
  type AttendanceFixes,
  type SessionAttendance,
  newcomerNoteId,
  type NewcomerNote,
  mergeIntroductions,
  withUpdate,
  type IntroRequestInput,
  type IntroRequestKind,
  type IntroRequestStatus,
  type IntroUpdate,
  type Introduction,
} from '@/lib/introductions-core';

export const SEED_INTRODUCTIONS = seedFile.entries as Introduction[];
export const SEED_NEWCOMER_NOTES = newcomerFile.notes as NewcomerNote[];
export const SEED_ATTENDANCE = attendanceFile.sessions as SessionAttendance[];
export const ATTENDANCE_FIXES = { aliases: attendanceFile.aliases, notPeople: attendanceFile.notPeople } as AttendanceFixes;

/** Who came to each session, oldest first: the seed with stored sessions laid over it. Falls back to the seed. */
export async function listAttendance(): Promise<SessionAttendance[]> {
  const stored = await (async () => {
    const pool = await ensureDpSchema();
    if (!pool) return [];
    const r = await pool.query(`SELECT session, names, source FROM dp_session_attendance`);
    return r.rows.map((row) => ({ session: row.session as string, names: row.names as string[], source: row.source as string }));
  })().catch(() => []);
  return dropHiddenNames(mergeAttendance(SEED_ATTENDANCE, stored), attendanceFile.hiddenNames);
}

export async function saveAttendance(a: SessionAttendance, by: string): Promise<SessionAttendance | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  await pool.query(
    `INSERT INTO dp_session_attendance (session, names, source, updated_by, updated_at) VALUES ($1, $2::jsonb, $3, $4, clock_timestamp())
     ON CONFLICT (session) DO UPDATE SET names = EXCLUDED.names, source = EXCLUDED.source, updated_by = EXCLUDED.updated_by, updated_at = clock_timestamp()`,
    [a.session, JSON.stringify(a.names), a.source || 'transcript speakers', by],
  );
  return a;
}

/** The "For newcomers" notes: the seed with stored ones laid over it. Falls back to the seed without a database. */
export async function listNewcomerNotes(opts: { includeHidden?: boolean } = {}): Promise<NewcomerNote[]> {
  const stored = await (async () => {
    const pool = await ensureDpSchema();
    if (!pool) return [];
    const r = await pool.query(`SELECT note FROM dp_newcomer_note`);
    return r.rows.map((row) => row.note as NewcomerNote);
  })().catch(() => []);
  return mergeNewcomerNotes(SEED_NEWCOMER_NOTES, stored, opts);
}

export async function saveNewcomerNote(note: NewcomerNote, by: string): Promise<NewcomerNote | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  await pool.query(
    `INSERT INTO dp_newcomer_note (id, note, updated_by, updated_at) VALUES ($1, $2::jsonb, $3, clock_timestamp())
     ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note, updated_by = EXCLUDED.updated_by, updated_at = clock_timestamp()`,
    [newcomerNoteId(note), JSON.stringify(note), by],
  );
  return note;
}

export type IntroRequestRow = IntroRequestInput & {
  id: string;
  createdAt: string;
  status: IntroRequestStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
};

const PER_ADDRESS_PER_HOUR = 10;
const ALL_PER_DAY = 200;
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

async function storedEntries(): Promise<Introduction[]> {
  const pool = await ensureDpSchema();
  if (!pool) return [];
  const r = await pool.query(`SELECT entry FROM dp_intro_entry`);
  return r.rows.map((row) => row.entry as Introduction);
}

/** What /people shows: the seed with stored rows laid over it. Falls back to the seed if the database is down. */
export async function listIntroductions(opts: { includeHidden?: boolean } = {}): Promise<Introduction[]> {
  const stored = await storedEntries().catch(() => []);
  return mergeIntroductions(SEED_INTRODUCTIONS, stored, opts);
}

export async function getIntroduction(slug: string): Promise<Introduction | null> {
  return (await listIntroductions({ includeHidden: true })).find((e) => e.slug === slug) ?? null;
}

export async function saveIntroduction(entry: Introduction, by: string): Promise<Introduction | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  await pool.query(
    `INSERT INTO dp_intro_entry (slug, entry, updated_by, updated_at) VALUES ($1, $2::jsonb, $3, clock_timestamp())
     ON CONFLICT (slug) DO UPDATE SET entry = EXCLUDED.entry, updated_by = EXCLUDED.updated_by, updated_at = clock_timestamp()`,
    [entry.slug, JSON.stringify(entry), by],
  );
  return entry;
}

export async function addIntroductionUpdate(slug: string, update: IntroUpdate, by: string): Promise<Introduction | null> {
  const current = await getIntroduction(slug);
  if (!current) return null;
  return saveIntroduction(withUpdate(current, update), by);
}

export function introAddressKey(ip: string): string {
  return crypto.createHash('sha256').update(`intro-request:${ip || 'unknown'}`).digest('hex').slice(0, 32);
}

/**
 * Stores a request. Anyone can open the form, so nothing changes on the page by itself. When we hold the address
 * the person registered with, a confirm link goes there and their click applies it; otherwise it waits in /admin.
 */
export async function createIntroRequest(
  input: IntroRequestInput,
  addressKey: string,
): Promise<{ ok: true; id: string; confirmSent: boolean } | { ok: false; error: 'no_database' | 'too_many' }> {
  const pool = await ensureDpSchema();
  if (!pool) return { ok: false, error: 'no_database' };
  const counts = await pool.query(
    `SELECT count(*) FILTER (WHERE address_key = $1 AND created_at > now() - interval '1 hour') AS mine,
            count(*) FILTER (WHERE created_at > now() - interval '1 day') AS everyone
       FROM dp_intro_request`,
    [addressKey],
  );
  if (Number(counts.rows[0].mine) >= PER_ADDRESS_PER_HOUR || Number(counts.rows[0].everyone) >= ALL_PER_DAY) {
    return { ok: false, error: 'too_many' };
  }
  const id = crypto.randomUUID();
  await pool.query(
    `INSERT INTO dp_intro_request (id, slug, kind, proposed, note, contact, address_key) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [id, input.slug, input.kind, input.proposed, input.note, input.contact, addressKey],
  );
  const confirmSent = await sendConfirmLink(id, input).catch(() => false);
  return { ok: true, id, confirmSent };
}

const tokenHash = (token: string) => crypto.createHash('sha256').update(`intro-confirm:${token}`).digest('hex');

/** Mails a one-time link (7 days) to the person's registered address. Not more than one per entry an hour. */
async function sendConfirmLink(id: string, input: IntroRequestInput): Promise<boolean> {
  const email = await getIntroContact(input.slug);
  if (!email || !resendConfigured()) return false;
  const pool = await ensureDpSchema();
  if (!pool) return false;
  const recent = await pool.query(
    `SELECT 1 FROM dp_intro_request WHERE slug = $1 AND confirm_sent_at > now() - interval '1 hour' LIMIT 1`,
    [input.slug],
  );
  if (recent.rowCount) return false;
  const entry = await getIntroduction(input.slug);
  if (!entry) return false;
  const token = crypto.randomBytes(24).toString('base64url');
  const url = `${publicBase()}/people/confirm?token=${token}`;
  const what = input.kind === 'remove' ? 'take your introduction off the page' : 'change your introduction';
  const sent = await sendPadEmail({
    to: email,
    subject: input.kind === 'remove' ? 'Confirm: take your introduction off Desirable Properties' : 'Confirm the change to your introduction',
    text: `Hello ${entry.name},\n\nSomeone asked to ${what} on ${publicBase()}/people. If it was you, confirm here:\n${url}\n\nIf it was not you, ignore this email and nothing changes. The link works for 7 days.\n`,
    html: `<p>Hello ${esc(entry.name)},</p><p>Someone asked to ${what} on <a href="${publicBase()}/people">the Desirable Properties introductions page</a>. If it was you, confirm here:</p><p><a href="${url}">Confirm</a></p><p>If it was not you, ignore this email and nothing changes. The link works for 7 days.</p>`,
    unsubscribeUrl: `${publicBase()}/mail-preferences`,
    kind: 'intro_confirm',
  });
  if (!sent.ok) return false;
  await pool.query(
    `UPDATE dp_intro_request SET token_hash = $2, token_expires_at = now() + interval '7 days', confirm_sent_at = clock_timestamp() WHERE id = $1`,
    [id, tokenHash(token)],
  );
  return true;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

/** What a confirm link would do, for the confirm page. */
export async function peekConfirm(token: string): Promise<{ name: string; kind: IntroRequestKind; proposed: string } | null> {
  const pool = await ensureDpSchema();
  if (!pool || !token) return null;
  const r = await pool.query(
    `SELECT slug, kind, proposed FROM dp_intro_request WHERE token_hash = $1 AND token_expires_at > now() AND status = 'new'`,
    [tokenHash(token)],
  );
  const row = r.rows[0];
  const e = row ? await getIntroduction(String(row.slug)) : null;
  return row && e ? { name: e.name, kind: row.kind as IntroRequestKind, proposed: String(row.proposed || '') } : null;
}

/** The person clicked Confirm: apply the request (once). 'review' = valid, but an admin must look (e.g. no text). */
export async function confirmIntroRequest(token: string): Promise<'applied' | 'review' | 'invalid' | 'no_database'> {
  const pool = await ensureDpSchema();
  if (!pool) return 'no_database';
  if (!token) return 'invalid';
  const r = await pool.query(
    `UPDATE dp_intro_request SET token_hash = NULL WHERE token_hash = $1 AND token_expires_at > now() AND status = 'new'
     RETURNING id, slug, kind, proposed`,
    [tokenHash(token)],
  );
  const row = r.rows[0];
  if (!row) return 'invalid';
  const e = await getIntroduction(String(row.slug));
  const next = e ? applyConfirmedRequest(e, { kind: row.kind as IntroRequestKind, proposed: String(row.proposed || '') }) : null;
  if (!next) {
    await pool.query(`UPDATE dp_intro_request SET note = note || $2 WHERE id = $1`, [row.id, '\n[confirmed by email; needs a look]']);
    return 'review';
  }
  await saveIntroduction(next, 'confirmed by the person (email link)');
  await pool.query(
    `UPDATE dp_intro_request SET status = 'applied', reviewed_by = 'confirmed by email', reviewed_at = clock_timestamp() WHERE id = $1`,
    [row.id],
  );
  return 'applied';
}

export async function getIntroContact(slug: string): Promise<string | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const r = await pool.query(`SELECT email FROM dp_intro_contact WHERE slug = $1`, [slug]);
  return r.rows[0] ? String(r.rows[0].email) : null;
}

export async function setIntroContact(slug: string, email: string | null, source: string): Promise<boolean | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  if (!email) {
    await pool.query(`DELETE FROM dp_intro_contact WHERE slug = $1`, [slug]);
    return true;
  }
  await pool.query(
    `INSERT INTO dp_intro_contact (slug, email, source, updated_at) VALUES ($1,$2,$3, clock_timestamp())
     ON CONFLICT (slug) DO UPDATE SET email = EXCLUDED.email, source = EXCLUDED.source, updated_at = clock_timestamp()`,
    [slug, email, source],
  );
  return true;
}

/** Which entries have a confirm address (admin only; the addresses themselves are not sent to the browser). */
export async function contactSlugs(): Promise<string[]> {
  const pool = await ensureDpSchema();
  if (!pool) return [];
  const r = await pool.query(`SELECT slug FROM dp_intro_contact`);
  return r.rows.map((x) => String(x.slug));
}

export async function listIntroRequests(status?: string): Promise<IntroRequestRow[] | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const filter = (INTRO_REQUEST_STATUSES as readonly string[]).includes(status || '') ? status : null;
  const r = await pool.query(
    `SELECT * FROM dp_intro_request WHERE ($1::text IS NULL OR status = $1) ORDER BY created_at DESC LIMIT 500`,
    [filter],
  );
  return r.rows.map((row) => ({
    id: String(row.id),
    createdAt: iso(row.created_at) || '',
    slug: String(row.slug),
    kind: row.kind as IntroRequestKind,
    proposed: String(row.proposed || ''),
    note: String(row.note || ''),
    contact: String(row.contact || ''),
    status: row.status as IntroRequestStatus,
    reviewedBy: (row.reviewed_by as string) || null,
    reviewedAt: iso(row.reviewed_at),
  }));
}

export async function setIntroRequestStatus(id: string, status: string, by: string): Promise<boolean | null> {
  if (!(INTRO_REQUEST_STATUSES as readonly string[]).includes(status)) return false;
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const r = await pool.query(
    `UPDATE dp_intro_request SET status = $2, reviewed_by = CASE WHEN $2 = 'new' THEN NULL ELSE $3 END,
            reviewed_at = CASE WHEN $2 = 'new' THEN NULL ELSE clock_timestamp() END WHERE id = $1`,
    [id, status, by],
  );
  return (r.rowCount ?? 0) > 0;
}
