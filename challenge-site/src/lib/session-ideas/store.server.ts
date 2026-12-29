import 'server-only';
import { randomUUID } from 'crypto';
import { cookies } from 'next/headers';
import type pg from 'pg';
import seedFile from '@/data/session-ideas.json';
import { resolvedSession } from '@/data/sessions/registry';
import { resolveAdminEmail } from '@/lib/dp-admin-auth';
import { govHubPad } from '@/lib/session-ideas/govhub.server';
import { fresh, padRequest, sessionLabel, waiting, type FirstVersion } from '@/lib/session-ideas/versions';
import { getGovHubBaseUrl } from '@/lib/web3auth-config';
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
  const out = [];
  for (const session of (await sessionsWithIdeas()).reverse()) {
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
  setPadOpen: async (slug, open) => (await govHubPad(open ? 'reopen' : 'close', { slug })).ok,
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

/* ---------------- first versions ---------------- */

async function sessionsWithIdeas(): Promise<string[]> {
  const pool = await readPool();
  const stored = pool ? (await pool.query(`SELECT DISTINCT session FROM dp_session_idea`)).rows.map((r) => String(r.session)) : [];
  return [...new Set([...Object.keys(SEED), ...stored])].sort().reverse();
}

async function versionsOf(session: string): Promise<Map<string, FirstVersion>> {
  const pool = await readPool();
  if (!pool || !(await pool.query(`SELECT to_regclass('public.dp_session_idea_version') IS NOT NULL AS ok`)).rows[0]?.ok) return new Map();
  const r = await pool.query(`SELECT idea_id, version FROM dp_session_idea_version WHERE session = $1`, [session]);
  return new Map(r.rows.map((x) => [String(x.idea_id), x.version as FirstVersion]));
}

/** The clickable page of an idea's first version, while its pad is open. */
export async function readPrototype(session: string, ideaId: string): Promise<{ title: string; html: string; padHref: string } | null> {
  await primeSessionState();
  if (!resolvedSession(session)) return null;
  const r = await rows(session);
  const idea = r.ideas.find((i) => i.id === ideaId);
  const st = r.status[ideaId];
  if (!idea || !st?.padHref || !st.padSlug || st.padClosed || st.held || !standing(idea, r.choices).stays) return null;
  const v = (await versionsOf(session)).get(ideaId);
  return v?.prototype ? { title: v.title, html: v.prototype, padHref: st.padHref } : null;
}

const MAKER = 'box2 (first versions)';

/**
 * Opens the pads of versions that are made and not open yet: at once, or on the job's next look when Gov Hub did not
 * answer or the session's own page is not live yet (the pad links to it).
 */
export async function openMadePads(origin: string): Promise<{ opened: string[]; problems: string[] }> {
  const opened: string[] = [];
  const problems: string[] = [];
  await primeSessionState();
  for (const session of await sessionsWithIdeas()) {
    const made = await versionsOf(session);
    if (!made.size || !resolvedSession(session)) continue;
    const r = await rows(session);
    for (const [ideaId, version] of made) {
      const idea = r.ideas.find((i) => i.id === ideaId);
      const st = r.status[ideaId] ?? {};
      if (!idea || st.padHref || st.held || !standing(idea, r.choices).stays) continue;
      const got = await govHubPad('open', padRequest(origin, session, idea, version));
      if (!got.ok) {
        problems.push(`${session}/${ideaId}: ${got.error}`);
        continue;
      }
      const pad = { padSlug: got.slug, padHref: `${getGovHubBaseUrl()}${got.path}` };
      await deps.saveStatus(session, ideaId, { ...st, ...pad, tries: undefined, problem: undefined }, MAKER);
      // Held or taken back while the pad was being opened: close it again.
      const now = await rows(session);
      if (now.status[ideaId]?.held || !standing(idea, now.choices).stays) await deps.setPadOpen(got.slug, false);
      opened.push(`${session}/${ideaId}`);
    }
  }
  return { opened, problems };
}

/** What the job makes next, with what people added under each idea since. */
export async function versionQueue(now: Date) {
  const out = [];
  for (const session of await sessionsWithIdeas()) {
    const r = await rows(session);
    const made = new Set((await versionsOf(session)).keys());
    for (const idea of waiting(r, made)) {
      const st = r.status[idea.id] ?? {};
      if (!st.started && !fresh(session, now)) continue;
      const notes = r.responses.filter((x) => x.idea_id === idea.id && x.kind === 'note' && !x.withdrawn_at && !x.hidden_at).map((x) => x.body);
      out.push({ session, sessionLabel: sessionLabel(session), idea, notes, problem: st.problem ?? null });
    }
  }
  return out;
}

export type VersionSaved = { ok: true } | { ok: false; code: 'not_waiting' | 'no_database' };

export async function saveVersion(session: string, ideaId: string, version: FirstVersion): Promise<VersionSaved> {
  if (!getDpPool()) return { ok: false, code: 'no_database' };
  const pool = await writePool();
  // Held, taken back or linked by hand while Claude was making it: it is dropped.
  if (!waiting(await rows(session), new Set((await versionsOf(session)).keys())).some((i) => i.id === ideaId)) return { ok: false, code: 'not_waiting' };
  await pool.query(`INSERT INTO dp_session_idea_version (session, idea_id, version) VALUES ($1, $2, $3::jsonb) ON CONFLICT DO NOTHING`, [
    session, ideaId, JSON.stringify(version),
  ]);
  return { ok: true };
}

/** A try that failed. After a few the idea waits until a site admin starts it again. */
export async function noteFailedTry(session: string, ideaId: string, problem: string): Promise<void> {
  const r = await rows(session);
  if (!r.ideas.some((i) => i.id === ideaId)) return;
  const st = r.status[ideaId] ?? {};
  await deps.saveStatus(session, ideaId, { ...st, tries: (st.tries ?? 0) + 1, problem: problem.slice(0, 500) }, MAKER);
}
