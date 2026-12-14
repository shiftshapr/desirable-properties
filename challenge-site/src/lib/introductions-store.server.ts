import 'server-only';
import crypto from 'crypto';
import seedFile from '@/data/introductions.json';
import { ensureDpSchema } from '@/lib/dp-db';
import {
  INTRO_REQUEST_STATUSES,
  mergeIntroductions,
  withUpdate,
  type IntroRequestInput,
  type IntroRequestKind,
  type IntroRequestStatus,
  type IntroUpdate,
  type Introduction,
} from '@/lib/introductions-core';

export const SEED_INTRODUCTIONS = seedFile.entries as Introduction[];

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

/** Stores a request. A removal request takes the entry off the page at once; an admin can put it back. */
export async function createIntroRequest(
  input: IntroRequestInput,
  addressKey: string,
): Promise<{ ok: true; id: string; hidden: boolean } | { ok: false; error: 'no_database' | 'too_many' }> {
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
  let hidden = false;
  if (input.kind === 'remove') {
    const e = await getIntroduction(input.slug);
    if (e && !e.hidden) {
      await saveIntroduction({ ...e, hidden: true }, 'removal request from /people');
      hidden = true;
    }
  }
  return { ok: true, id, hidden };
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
