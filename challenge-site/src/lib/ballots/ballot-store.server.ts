import 'server-only';
import type pg from 'pg';
import { cookies } from 'next/headers';
import { readSession } from '@/lib/auth-session';
import { ARRIVAL_COOKIE, decodeArrival, voteAttribution } from '@/lib/attribution/attribution-core';
import { sessionBallots, sessionScreenings } from '@/data/sessions/registry';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { secondsFinal } from '@/lib/sessions/session-seconds-store.server';
import type { BallotDefinition, BallotDeps, BallotOverride, ResolvedBallot, SaveResult } from '@/lib/ballots/ballot-core';
import { applyScreening } from '@/lib/ballots/ballot-screening-core';
import { activeScreeningDeps } from '@/lib/screening/screening-store.server';
import { screenQuestions } from '@/lib/screening/screening-core';
import { BALLOT_ATTRIBUTION_SCHEMA_SQL } from '@/lib/ballots/ballot-schema';
import { getDpPool } from '@/lib/dp-db';
import { allowHit } from '@/lib/listening/rate-limit.server';
import { forgetPublic, PAD_VOTES_SCOPE, padVotesFetch, padVotesPublic } from '@/lib/pad-votes/govhub.server';
import type { BallotResults } from '@/lib/ballots/ballot-core';
import { storeVotes } from '@/lib/ballots/ballot-core';

/**
 * Real dependencies for the ballot handlers (ballot-core.ts). Gov Hub is the only store of votes
 * (handoff/specs/pad-votes-govhub-api.md); the DP site keeps only arrival attribution (dp_ballot_vote_attribution).
 * Reads never create tables.
 */

let schemaReady: Promise<void> | null = null;

async function ensureAttributionSchema(pool: pg.Pool): Promise<void> {
  if (!schemaReady) {
    schemaReady = pool.query(BALLOT_ATTRIBUTION_SCHEMA_SQL).then(() => undefined);
    schemaReady.catch(() => {
      schemaReady = null;
    });
  }
  await schemaReady;
}

/* ---------------- Screened ballots: what can be voted on ---------------- */

/** Final outcomes never change after the screening close (screenQuestions ignores later rows), so keep them. */
const resolvedCache = new Map<string, ResolvedBallot>();

/**
 * The questions open to a vote. A ballot without screening: itself. A screened ballot: nothing before the screening
 * close; after it, the questions with no standing objection at the close (and the held-back ones with reasons).
 * Throws when the screening record cannot be read: callers treat that as unavailable (fail closed), never as
 * "no objections".
 */
export async function resolveBallot(def: BallotDefinition, now = new Date()): Promise<ResolvedBallot> {
  if (!def.screenedBy) return { state: 'ready', votable: def, heldBack: [] };
  if (now.getTime() < new Date(def.opensAt).getTime()) return { state: 'pending' };
  await primeSessionState();
  const hit = resolvedCache.get(def.slug);
  if (hit && Date.now() >= new Date(def.opensAt).getTime()) return hit;
  const sdef = sessionScreenings()[def.screenedBy];
  if (!sdef) throw new Error(`${def.slug}: unknown screening ${def.screenedBy}`);
  if (sdef.closesAt !== new Date(def.opensAt).toISOString()) throw new Error(`${def.slug}: opensAt must be the screening close`);
  const deps = await activeScreeningDeps();
  const rows = await deps.rows(sdef.slug); // no catch: an unreadable record must not read as "no objections"
  const resolved = applyScreening(def, screenQuestions(sdef, rows, now), now);
  // Only a real-clock outcome is kept: a staging preview of a later time (asOf) must never fix the ballot early.
  if (Date.now() >= new Date(def.opensAt).getTime()) resolvedCache.set(def.slug, resolved);
  return resolved;
}

export async function getBallotOverride(slug: string): Promise<BallotOverride> {
  await primeSessionState();
  return govhubOverride(slug);
}

/**
 * How the account arrived, stored once with its first submission (ON CONFLICT DO NOTHING keeps the first; later
 * edits never change it). Best effort: the vote is already saved on Gov Hub, and a failure here only loses the
 * attribution.
 */
async function recordVoteAttribution(slug: string, userId: string): Promise<void> {
  const pool = getDpPool();
  if (!pool || !userId) return;
  try {
    await ensureAttributionSchema(pool);
    const a = voteAttribution(decodeArrival((await cookies()).get(ARRIVAL_COOKIE)?.value));
    await pool.query(
      `INSERT INTO dp_ballot_vote_attribution
         (ballot_slug, user_id, first_ref, last_ref, referral_code, referral_channel, utm_campaign, landed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (ballot_slug, user_id) DO NOTHING`,
      [slug, userId, a.firstRef, a.lastRef, a.referralCode, a.referralChannel, a.utmCampaign, a.landedAt],
    );
  } catch (err) {
    console.warn('[ballot] attribution not recorded:', err instanceof Error ? err.message : err);
  }
}

/* ---------------- Gov Hub, the store of record for votes ---------------- */

type GhBallot = {
  slug: string;
  status: 'scheduled' | 'open' | 'closed' | 'counted' | 'published' | 'cancelled';
  closes_at: string;
  published_at: string | null;
  definition_sha256: string;
  results: BallotResults | null;
  /** Accounts that have voted so far (Gov Hub: a count of people while voting runs; never a tally). */
  voters?: number;
};

const registered = new Map<string, number>();
const REGISTER_MS = 10 * 60_000;

/**
 * Register (or confirm) the definition in code with Gov Hub. Gov Hub refuses a change once the ballot has opened.
 * A screened ballot is registered only after its screening has closed, with the questions that went to the ballot:
 * it is created already open, so Gov Hub never holds a question that the council held back. Returns false when a
 * screened ballot could not be registered (not yet, or the screening record could not be read).
 */
async function ensureRegistered(slug: string): Promise<boolean> {
  await primeSessionState();
  const def = sessionBallots()[slug];
  if (!def) return true;
  // A question that waited for a second is on the ballot only if seconded before the review closed: register only
  // once those seconds have been read after the close, so Gov Hub never freezes a ballot missing one.
  if (!secondsFinal(slug)) return false;
  const at = registered.get(slug);
  if (at && Date.now() - at < REGISTER_MS) return true;
  let body: BallotDefinition = def;
  if (def.screenedBy) {
    const resolved = await resolveBallot(def).catch((err) => {
      console.error('[pad-votes] screening outcome unreadable; ballot not registered:', slug, err instanceof Error ? err.message : err);
      return null;
    });
    if (!resolved || resolved.state !== 'ready') return false;
    if (!resolved.votable.questions.length) return false; // the council held back every question: nothing to vote on
    body = resolved.votable;
  }
  const r = await padVotesFetch(`/admin/${PAD_VOTES_SCOPE}/ballots`, {
    as: 'admin',
    method: 'POST',
    body: { ...body, eligibility: { rule: 'signed_in' } },
  });
  if (r.ok) {
    registered.set(slug, Date.now());
    forgetPublic(`/ballots/${PAD_VOTES_SCOPE}/${slug}`);
  } else if (!r.unavailable) {
    // ballot_frozen: the definition in code differs from the one people voted on. Gov Hub keeps its own.
    console.error('[pad-votes] ballot registration refused:', slug, r.status, String(r.data.code || ''));
    registered.set(slug, Date.now());
  }
  return true;
}

async function ghBallot(slug: string): Promise<GhBallot | 'unavailable' | null> {
  await ensureRegistered(slug);
  const r = await padVotesPublic<GhBallot>(`/ballots/${PAD_VOTES_SCOPE}/${encodeURIComponent(slug)}`);
  if (r.ok) return r.data;
  return r.unavailable ? 'unavailable' : null;
}

async function govhubOverride(slug: string): Promise<BallotOverride> {
  const b = await ghBallot(slug);
  if (b === 'unavailable') return { status: 'unavailable', publishedAt: null };
  if (!b) {
    // A screened ballot past its opening that Gov Hub does not hold yet: voting cannot be recorded, so say so.
    const def = sessionBallots()[slug];
    if (def?.screenedBy && Date.now() >= new Date(def.opensAt).getTime()) return { status: 'unavailable', publishedAt: null };
    return null;
  }
  const status =
    b.status === 'published' ? 'published' : b.status === 'open' ? 'open' : b.status === 'scheduled' ? 'scheduled' : 'closed';
  return { status, publishedAt: b.published_at, closesAt: b.closes_at };
}

async function govhubMyVotes(slug: string): Promise<Record<string, string>> {
  const r = await padVotesFetch<{ my_choices: Record<string, string> }>(`/ballots/${PAD_VOTES_SCOPE}/${encodeURIComponent(slug)}/me`, {
    as: 'user',
  });
  return r.ok ? r.data.my_choices || {} : {};
}

async function govhubSaveVotes(def: BallotDefinition, userId: string, votes: Record<string, string>): Promise<SaveResult> {
  if (!(await ensureRegistered(def.slug))) return { ok: false, code: 'unavailable' };
  const r = await padVotesFetch<{ cast_at: string }>(`/ballots/${PAD_VOTES_SCOPE}/${encodeURIComponent(def.slug)}/vote`, {
    as: 'user',
    method: 'POST',
    body: { votes: storeVotes(def, votes) },
  });
  if (r.ok) {
    forgetPublic(`/ballots/${PAD_VOTES_SCOPE}/${def.slug}`);
    await recordVoteAttribution(def.slug, userId);
    return { ok: true, savedAt: r.data.cast_at || new Date().toISOString() };
  }
  if (r.unavailable) return { ok: false, code: 'unavailable' };
  if (r.status === 403 && r.data.code === 'not_eligible') return { ok: false, code: 'not_eligible' };
  if (r.status === 409) return { ok: false, code: 'not_open' };
  throw new Error(`Gov Hub refused the vote: ${r.status} ${String(r.data.code || '')}`);
}

async function govhubResults(def: BallotDefinition): Promise<BallotResults | null> {
  const b = await ghBallot(def.slug);
  return b && b !== 'unavailable' ? b.results : null;
}

export const ballotDeps: BallotDeps = {
  readSession: async () => {
    const s = await readSession();
    return s ? { userId: s.userId, username: s.username, displayName: s.displayName } : null;
  },
  getDefinition: (slug) => sessionBallots()[slug] ?? null,
  getOverride: (slug) => govhubOverride(slug).catch(() => ({ status: 'unavailable', publishedAt: null }) as BallotOverride),
  resolve: (def, now) => resolveBallot(def, now),
  myVotes: govhubMyVotes,
  saveVotes: govhubSaveVotes,
  resultRows: async () => [],
  results: govhubResults,
  voterCount: async (slug) => {
    const b = await ghBallot(slug);
    return b && b !== 'unavailable' && typeof b.voters === 'number' ? b.voters : null;
  },
  allowHit: (key, max, windowMs) => allowHit(key, max, windowMs),
};

/** Turnout so far for the countdown above the vote (activeBallotDeps; null when the store can't be read). */
export async function ballotVoterCount(slug: string): Promise<number | null> {
  const deps = activeBallotDeps();
  return deps.voterCount ? deps.voterCount(slug).catch(() => null) : null;
}

/** The deps the ballot route uses (Gov Hub). Call primeSessionState() first: getDefinition reads the loaded session
 * state (ballots opened from the admin). */
export function activeBallotDeps(): BallotDeps {
  return ballotDeps;
}
