import 'server-only';
import { randomUUID } from 'crypto';
import { ensureDpSchema, getDpPool } from '@/lib/dp-db';
import { sessionEntry } from '@/data/sessions/registry';
import {
  checkAction,
  SESSION_STATE_ACTIONS,
  type SessionStateAction,
  type SessionStateEvent,
  type StateCheck,
} from '@/lib/sessions/session-state-core';
import { sessionStateSnapshot, setSessionStateSnapshot } from '@/lib/sessions/session-state';
import { primeSessionSeconds } from '@/lib/sessions/session-seconds-store.server';

/**
 * The session state store (table dp_session_state_event in the DP database). Readers call primeSessionState() before
 * using the session registry; it reloads at most every TTL_MS. When the database cannot be read, the last snapshot
 * is kept (and an empty one before the first read): a session opened only from the admin then stays closed.
 */
const TTL_MS = 15_000;
let loadedAt = 0;
let loading: Promise<void> | null = null;

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

async function readAll(): Promise<SessionStateEvent[] | null> {
  const pool = getDpPool();
  if (!pool) return [];
  const exists = await pool.query(`SELECT to_regclass('public.dp_session_state_event') IS NOT NULL AS ok`);
  if (!exists.rows[0]?.ok) return [];
  const r = await pool.query(
    `SELECT id, session_slug, action, at, by_name, note, created_at FROM dp_session_state_event ORDER BY created_at`,
  );
  return r.rows
    .filter((row) => (SESSION_STATE_ACTIONS as readonly string[]).includes(String(row.action)))
    .map((row) => ({
      id: String(row.id),
      slug: String(row.session_slug),
      action: row.action as SessionStateAction,
      at: iso(row.at),
      by: String(row.by_name),
      note: row.note == null ? null : String(row.note),
      createdAt: iso(row.created_at),
    }));
}

export async function primeSessionState(force = false): Promise<readonly SessionStateEvent[]> {
  if (!force && Date.now() - loadedAt < TTL_MS) return sessionStateSnapshot();
  if (!loading) {
    loading = readAll()
      .then((events) => {
        if (events) setSessionStateSnapshot(events);
        loadedAt = Date.now();
      })
      .catch((err) => {
        console.error('[session-state] store unreadable; keeping the last snapshot:', err instanceof Error ? err.message : err);
      })
      .finally(() => {
        loading = null;
      });
  }
  await loading;
  // Seconds given during the review decide which waiting questions reach screening and the ballot.
  await primeSessionSeconds();
  return sessionStateSnapshot();
}

export type AppendResult = ({ ok: true; event: SessionStateEvent }) | (StateCheck & { ok: false });

/**
 * Record an admin action, checked against the freshest state under a per-session advisory lock so two clicks cannot
 * both open a review.
 */
export async function appendSessionState(input: {
  slug: string;
  action: SessionStateAction;
  at: string;
  by: string;
  note: string | null;
  adminEmail: string;
}): Promise<AppendResult> {
  const entry = sessionEntry(input.slug);
  if (!entry) return { ok: false, code: 'unknown_session', message: 'No such session.' };
  const pool = await ensureDpSchema();
  if (!pool) return { ok: false, code: 'no_database', message: 'The DP database is not configured.' };
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`dp_session_state:${input.slug}`]);
    const r = await client.query(
      `SELECT id, session_slug, action, at, by_name, note, created_at
         FROM dp_session_state_event WHERE session_slug = $1 ORDER BY created_at`,
      [input.slug],
    );
    const dbNow = new Date((await client.query('SELECT now() AS n')).rows[0].n);
    const events: SessionStateEvent[] = r.rows.map((row) => ({
      id: String(row.id),
      slug: String(row.session_slug),
      action: row.action as SessionStateAction,
      at: iso(row.at),
      by: String(row.by_name),
      note: row.note == null ? null : String(row.note),
      createdAt: iso(row.created_at),
    }));
    const at = new Date(input.at).toISOString();
    const check = checkAction(entry, events, input.action, at, dbNow);
    if (!check.ok) {
      await client.query('ROLLBACK');
      return check;
    }
    const id = randomUUID();
    const w = await client.query(
      `INSERT INTO dp_session_state_event (id, session_slug, action, at, by_name, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING created_at`,
      [id, input.slug, input.action, at, input.by, input.note, input.adminEmail],
    );
    await client.query('COMMIT');
    await primeSessionState(true);
    return {
      ok: true,
      event: { id, slug: input.slug, action: input.action, at, by: input.by, note: input.note, createdAt: iso(w.rows[0].created_at) },
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
