import 'server-only';
import { randomUUID } from 'crypto';
import { cookies } from 'next/headers';
import type pg from 'pg';
import seedFile from '@/data/session-ideas.json';
import { resolvedSession } from '@/data/sessions/registry';
import { resolveAdminEmail } from '@/lib/dp-admin-auth';
import { readSession } from '@/lib/auth-session';
import { getDpPool } from '@/lib/dp-db';
import { allowHit } from '@/lib/listening/rate-limit.server';
import { councilSeats, primeCouncilSeats } from '@/lib/pad-votes/govhub.server';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import {
  LIMITS,
  ideasView,
  standing,
  type IdeaRows,
  type IdeaStatus,
  type IdeasDeps,
  type IdeasView,
  type ResponseRow,
  type SessionIdea,
  type VoiceChoice,
} from '@/lib/session-ideas/core';
import { SESSION_IDEAS_SCHEMA_SQL } from '@/lib/session-ideas/schema';

/** Ideas kept in the repo, for sessions sorted before the job ran. Stored ones replace a session's whole list. */
const SEED = seedFile.sessions as unknown as Record<string, SessionIdea[]>;

const iso = (v: unknown): string | null => (v == null ? null : v instanceof Date ? v.toISOString() : String(v));
const UUID_RE = /^[0-9a-f-]{36}$/i;

let schemaReady: Promise<void> | null = null;
async function writePool(): Promise<pg.Pool> {
  const pool = getDpPool();
  if (!pool) throw new Error('DP database is not configured');
  if (!schemaReady) {
    schemaReady = pool.query(SESSION_IDEAS_SCHEMA_SQL).then(() => undefined);
    schemaReady.catch(() => {
      schemaReady = null;
    });
  }
  await schemaReady;
  return pool;
}

async function readPool(): Promise<pg.Pool | null> {
  const pool = getDpPool();
  if (!pool) return null;
  const r = await pool.query(`SELECT to_regclass('public.dp_session_idea_response') IS NOT NULL AS ok`);
  return r.rows[0]?.ok ? pool : null;
}

async function rows(session: string): Promise<IdeaRows> {
  const seed = SEED[session] ?? [];
  const pool = await readPool();
  if (!pool) return { ideas: seed, status: {}, choices: [], responses: [] };
  const [ideas, status, voices, responses] = await Promise.all([
    pool.query(`SELECT idea FROM dp_session_idea WHERE session = $1 ORDER BY position`, [session]),
    pool.query(`SELECT idea_id, status FROM dp_session_idea_status WHERE session = $1`, [session]),
    pool.query(`SELECT idea_id, person, choice FROM dp_session_idea_voice WHERE session = $1`, [session]),
    pool.query(`SELECT * FROM dp_session_idea_response WHERE session = $1 ORDER BY created_at`, [session]),
  ]);
  return {
    ideas: ideas.rows.length ? ideas.rows.map((r) => r.idea as SessionIdea) : seed,
    status: Object.fromEntries(status.rows.map((r) => [String(r.idea_id), r.status as IdeaStatus])),
    choices: voices.rows.map((r) => ({ ideaId: String(r.idea_id), person: String(r.person), choice: r.choice as VoiceChoice['choice'] })),
    responses: responses.rows.map(
      (r): ResponseRow => ({
        id: String(r.id),
        idea_id: String(r.idea_id),
        user_id: String(r.user_id),
        name: String(r.name),
        kind: r.kind as ResponseRow['kind'],
        body: String(r.body),
        created_at: iso(r.created_at) || '',
        withdrawn_at: iso(r.withdrawn_at),
        hidden_at: iso(r.hidden_at),
        hidden_by_name: r.hidden_by_name == null ? null : String(r.hidden_by_name),
        hidden_reason: r.hidden_reason == null ? null : String(r.hidden_reason),
      }),
    ),
  };
}

/** Replaces one session's sorted ideas. What people wrote, held or took back is kept apart and stays. */
export async function saveIdeas(session: string, ideas: SessionIdea[], by: string): Promise<boolean> {
  if (!getDpPool()) return false;
  const pool = await writePool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`DELETE FROM dp_session_idea WHERE session = $1`, [session]);
    for (const [i, idea] of ideas.entries()) {
      await client.query(`INSERT INTO dp_session_idea (session, idea_id, position, idea, updated_by) VALUES ($1, $2, $3, $4::jsonb, $5)`, [
        session, idea.id, i, JSON.stringify(idea), by,
      ]);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  return true;
}

/** Every idea so far, for the job: what was raised before, and what must not come back because it was taken back. */
export async function earlierIdeas(): Promise<{ session: string; id: string; title: string; group: string; gone: boolean }[]> {
  const pool = await readPool();
  const stored = pool ? (await pool.query(`SELECT DISTINCT session FROM dp_session_idea`)).rows.map((r) => String(r.session)) : [];
  const out = [];
  for (const session of [...new Set([...Object.keys(SEED), ...stored])].sort()) {
    const r = await rows(session);
    for (const idea of r.ideas) {
      const gone = !standing(idea, r.choices).stays || Boolean(r.status[idea.id]?.held);
      out.push({ session, id: idea.id, title: idea.title, group: idea.group, gone });
    }
  }
  return out;
}

const deps: IdeasDeps = {
  readSession: async () => {
    const s = await readSession();
    return s && s.userId ? { userId: s.userId, displayName: s.displayName } : null;
  },
  isAdmin: async () => Boolean(await resolveAdminEmail(await cookies())),
  council: councilSeats,
  times: (session) => {
    const o = resolvedSession(session)?.occurrence;
    return o ? { opensAt: o.draftVisibleAt ?? null, heldTo: o.heldTo } : null;
  },
  rows,
  addResponse: async (session, r) => {
    const pool = await writePool();
    const q = await pool.query(
      `INSERT INTO dp_session_idea_response (id, session, idea_id, user_id, name, kind, body)
       SELECT $1, $2, $3, $4, $5, $6, $7
        WHERE $6 = 'help' OR (SELECT count(*) FROM dp_session_idea_response
          WHERE session = $2 AND idea_id = $3 AND user_id = $4 AND kind = 'note' AND withdrawn_at IS NULL) < $8
       ON CONFLICT DO NOTHING`,
      [randomUUID(), session, r.ideaId, r.userId, r.name, r.kind, r.body, LIMITS.notesPerPersonPerIdea],
    );
    return q.rowCount ? { ok: true } : { ok: false, code: r.kind === 'help' ? 'already' : 'too_many' };
  },
  withdrawResponse: async (session, id, userId) => {
    if (!UUID_RE.test(id)) return { ok: false, code: 'not_found' };
    const pool = await writePool();
    const q = await pool.query(
      `UPDATE dp_session_idea_response SET withdrawn_at = clock_timestamp()
        WHERE id = $1 AND session = $2 AND user_id = $3 AND withdrawn_at IS NULL`,
      [id, session, userId],
    );
    return q.rowCount ? { ok: true } : { ok: false, code: 'not_yours' };
  },
  withdrawHelp: async (session, ideaId, userId) => {
    const pool = await writePool();
    const q = await pool.query(
      `UPDATE dp_session_idea_response SET withdrawn_at = clock_timestamp()
        WHERE session = $1 AND idea_id = $2 AND user_id = $3 AND kind = 'help' AND withdrawn_at IS NULL`,
      [session, ideaId, userId],
    );
    return q.rowCount ? { ok: true } : { ok: false, code: 'not_found' };
  },
  hideResponse: async (session, id, by, reason) => {
    if (!UUID_RE.test(id)) return { ok: false, code: 'not_found' };
    const pool = await writePool();
    const q = await pool.query(
      `UPDATE dp_session_idea_response SET hidden_at = clock_timestamp(), hidden_by_user_id = $3, hidden_by_name = $4, hidden_reason = $5
        WHERE id = $1 AND session = $2 AND hidden_at IS NULL`,
      [id, session, by.userId, by.name, reason],
    );
    return q.rowCount ? { ok: true } : { ok: false, code: 'not_found' };
  },
  chooseVoice: async (session, ideaId, person, choice, by) => {
    const pool = await writePool();
    if (!choice) {
      await pool.query(`DELETE FROM dp_session_idea_voice WHERE session = $1 AND idea_id = $2 AND person = $3`, [session, ideaId, person]);
      return;
    }
    await pool.query(
      `INSERT INTO dp_session_idea_voice (session, idea_id, person, choice, updated_by) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (session, idea_id, person) DO UPDATE SET choice = EXCLUDED.choice, updated_by = EXCLUDED.updated_by, updated_at = clock_timestamp()`,
      [session, ideaId, person, choice, by],
    );
  },
  saveStatus: async (session, ideaId, status, by) => {
    const pool = await writePool();
    await pool.query(
      `INSERT INTO dp_session_idea_status (session, idea_id, status, updated_by) VALUES ($1, $2, $3::jsonb, $4)
       ON CONFLICT (session, idea_id) DO UPDATE SET status = EXCLUDED.status, updated_by = EXCLUDED.updated_by, updated_at = clock_timestamp()`,
      [session, ideaId, JSON.stringify(status), by],
    );
  },
  allowHit: (key, max, windowMs) => allowHit(key, max, windowMs),
};

/** The deps for this request, with the council seats and the sessions' live times loaded first. */
export async function activeIdeasDeps(): Promise<IdeasDeps> {
  await Promise.all([primeCouncilSeats().catch(() => []), primeSessionState()]);
  return deps;
}

/** For the session page. A database error shows the ideas kept in the repo, without notes. */
export async function readIdeasView(session: string): Promise<IdeasView | null> {
  const d = await activeIdeasDeps();
  const [viewer, admin] = await Promise.all([d.readSession().catch(() => null), d.isAdmin().catch(() => false)]);
  const safe: IdeasDeps = {
    ...d,
    rows: (s) => d.rows(s).catch((err) => {
      console.error('[session-ideas] could not read the ideas:', err instanceof Error ? err.message : err);
      return { ideas: SEED[s] ?? [], status: {}, choices: [], responses: [] };
    }),
  };
  return ideasView(session, safe, viewer, admin);
}
