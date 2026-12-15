import 'server-only';
import { randomUUID } from 'crypto';
import { ensureDpSchema } from '@/lib/dp-db';
import planSeed from '@/data/session-plan.json';
import { missingSeedRows, seedRows, sortPlan, type SessionPlanInput, type SessionPlanRow, type SessionPlanStatus } from '@/lib/sessions/session-plan-core';

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

function toRow(r: Record<string, unknown>): SessionPlanRow {
  return {
    id: String(r.id),
    date: r.date == null ? null : String(r.date),
    subject: String(r.subject),
    status: String(r.status) as SessionPlanStatus,
    source: String(r.source),
    notes: r.notes == null ? null : String(r.notes),
    updatedBy: String(r.updated_by),
    updatedAt: iso(r.updated_at),
  };
}

async function insert(pool: NonNullable<Awaited<ReturnType<typeof ensureDpSchema>>>, row: SessionPlanInput, by: string) {
  await pool.query(
    `INSERT INTO dp_session_plan (id, date, subject, status, source, notes, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [row.id ?? randomUUID(), row.date ?? null, row.subject, row.status, row.source, row.notes ?? null, by],
  );
}

/**
 * Every plan row, dated first. Seeds the table from session-plan.json the first time it is empty, and afterwards adds
 * any dated JSON row whose date the table lacks (never overwriting a row edited at /admin).
 */
export async function listSessionPlan(): Promise<SessionPlanRow[] | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  let r = await pool.query(`SELECT * FROM dp_session_plan`);
  if (!r.rows.length) {
    for (const row of seedRows(planSeed)) await insert(pool, row, 'seed (session-plan.json)').catch(() => {});
    r = await pool.query(`SELECT * FROM dp_session_plan`);
  } else {
    const add = missingSeedRows(seedRows(planSeed), r.rows.map((x: Record<string, unknown>) => (x.date == null ? null : String(x.date))));
    if (add.length) {
      for (const row of add) await insert(pool, row, 'seed (session-plan.json)').catch(() => {});
      r = await pool.query(`SELECT * FROM dp_session_plan`);
    }
  }
  return sortPlan(r.rows.map(toRow));
}

export async function saveSessionPlanRow(row: SessionPlanInput, by: string): Promise<{ ok: true; row: SessionPlanRow } | { ok: false; message: string }> {
  const pool = await ensureDpSchema();
  if (!pool) return { ok: false, message: 'The DP database is not configured.' };
  if (row.date) {
    const clash = await pool.query(`SELECT id FROM dp_session_plan WHERE date = $1 AND id <> $2`, [row.date, row.id ?? '']);
    if (clash.rows.length) return { ok: false, message: `${row.date} already has a subject; edit that one instead.` };
  }
  const id = row.id ?? randomUUID();
  const r = await pool.query(
    `INSERT INTO dp_session_plan (id, date, subject, status, source, notes, updated_by, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7, clock_timestamp())
     ON CONFLICT (id) DO UPDATE SET date = EXCLUDED.date, subject = EXCLUDED.subject, status = EXCLUDED.status,
       source = EXCLUDED.source, notes = EXCLUDED.notes, updated_by = EXCLUDED.updated_by, updated_at = clock_timestamp()
     RETURNING *`,
    [id, row.date ?? null, row.subject, row.status, row.source, row.notes ?? null, by],
  );
  return { ok: true, row: toRow(r.rows[0]) };
}

export async function deleteSessionPlanRow(id: string): Promise<boolean> {
  const pool = await ensureDpSchema();
  if (!pool) return false;
  const r = await pool.query(`DELETE FROM dp_session_plan WHERE id = $1`, [id]);
  return (r.rowCount ?? 0) > 0;
}
