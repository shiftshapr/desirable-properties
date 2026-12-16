import 'server-only';
import { ensureDpSchema } from '@/lib/dp-db';
import type { WorkflowEvent } from '@/lib/workflows/cycle-core';

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

/** Saves run events; an event already stored (same workflow, cycle, step, status, time, source) is kept once. */
export async function saveWorkflowEvents(events: readonly WorkflowEvent[]): Promise<number | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  let added = 0;
  for (const e of events) {
    const r = await pool.query(
      `INSERT INTO dp_workflow_event (workflow, cycle, step, status, at, detail, source) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (workflow, cycle, step, status, at, source) DO NOTHING`,
      [e.workflow, e.cycle, e.step, e.status, e.at, e.detail, e.source],
    );
    added += r.rowCount ?? 0;
  }
  return added;
}

/** Every run event of one cycle, oldest first; null when there is no database. */
export async function listWorkflowEvents(workflow: string, cycle: string): Promise<WorkflowEvent[] | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const r = await pool.query(
    `SELECT workflow, cycle, step, status, at, detail, source FROM dp_workflow_event WHERE workflow = $1 AND cycle = $2 ORDER BY at, id`,
    [workflow, cycle],
  );
  return r.rows.map((row) => ({
    workflow: String(row.workflow),
    cycle: String(row.cycle),
    step: String(row.step),
    status: String(row.status) as WorkflowEvent['status'],
    at: iso(row.at),
    detail: row.detail == null ? null : String(row.detail),
    source: String(row.source),
  }));
}
