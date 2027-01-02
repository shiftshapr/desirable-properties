import 'server-only';
import crypto from 'crypto';
import { ensureDpSchema } from '@/lib/dp-db';
import { INTEREST_STATUSES, type InterestInput, type InterestStatus, type WorkflowKey } from '@/lib/north-star';

export type InterestRow = InterestInput & {
  id: string;
  createdAt: string;
  status: InterestStatus;
  handledBy: string | null;
};

const PER_ADDRESS_PER_HOUR = 5;
const ALL_PER_DAY = 200;

export function interestAddressKey(ip: string): string {
  return crypto.createHash('sha256').update(`north-star:${ip || 'unknown'}`).digest('hex').slice(0, 32);
}

/** Stores one response. Only site admins can read it. */
export async function createInterest(
  input: InterestInput,
  addressKey: string,
): Promise<{ ok: true } | { ok: false; error: 'no_database' | 'too_many' }> {
  const pool = await ensureDpSchema();
  if (!pool) return { ok: false, error: 'no_database' };
  const counts = await pool.query(
    `SELECT count(*) FILTER (WHERE address_key = $1 AND created_at > now() - interval '1 hour') AS mine,
            count(*) FILTER (WHERE created_at > now() - interval '1 day') AS everyone
       FROM dp_north_star_interest`,
    [addressKey],
  );
  if (Number(counts.rows[0].mine) >= PER_ADDRESS_PER_HOUR || Number(counts.rows[0].everyone) >= ALL_PER_DAY) {
    return { ok: false, error: 'too_many' };
  }
  await pool.query(
    `INSERT INTO dp_north_star_interest (id, name, email, group_name, link, purpose, workflows, size, timing, address_key)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10)`,
    [crypto.randomUUID(), input.name, input.email, input.group, input.link, input.purpose, JSON.stringify(input.workflows), input.size, input.timing, addressKey],
  );
  return { ok: true };
}

/** Admin: every response, or those with one status, newest first. Null without a database. */
export async function listInterest(status?: string): Promise<InterestRow[] | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const filter = (INTEREST_STATUSES as readonly string[]).includes(status || '') ? status : null;
  const r = await pool.query(
    `SELECT * FROM dp_north_star_interest WHERE ($1::text IS NULL OR status = $1) ORDER BY created_at DESC LIMIT 500`,
    [filter],
  );
  return r.rows.map((row) => ({
    id: String(row.id),
    createdAt: new Date(row.created_at).toISOString(),
    name: String(row.name),
    email: String(row.email),
    group: String(row.group_name),
    link: String(row.link || ''),
    purpose: String(row.purpose),
    workflows: row.workflows as WorkflowKey[],
    size: String(row.size || ''),
    timing: String(row.timing || ''),
    status: row.status as InterestStatus,
    handledBy: (row.handled_by as string) || null,
  }));
}

export async function setInterestStatus(id: string, status: string, by: string): Promise<boolean | null> {
  if (!(INTEREST_STATUSES as readonly string[]).includes(status)) return false;
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const r = await pool.query(
    `UPDATE dp_north_star_interest SET status = $2::text, handled_by = CASE WHEN $2::text = 'new' THEN NULL ELSE $3 END WHERE id = $1`,
    [id, status, by],
  );
  return (r.rowCount ?? 0) > 0;
}
