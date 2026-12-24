import 'server-only';
import { publicName } from '@/lib/public-name';
import { readSession } from '@/lib/auth-session';
import { sessionScreenings } from '@/data/sessions/registry';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { councilSeats, primeCouncilSeats, signalRows, writeSignal } from '@/lib/pad-votes/govhub.server';
import {
  screeningView,
  type CouncilMember,
  type ObjectionRow,
  type ScreeningDefinition,
  type ScreeningDeps,
  type ScreeningView,
  type WriteResult,
} from '@/lib/screening/screening-core';
import { allowHit } from '@/lib/listening/rate-limit.server';

/**
 * Real dependencies for the screening handlers (screening-core.ts). Objections are Gov Hub signals (pad_kind
 * screening, pad_ref = ballot slug), and who may object is the council's current seats on Gov Hub
 * (handoff/specs/pad-votes-govhub-api.md). The site keeps no objection rows and no council list of its own.
 */

/** Objections on one session's draft, from Gov Hub (pad_kind screening, pad_ref = ballot slug). */
async function govhubRows(slug: string): Promise<ObjectionRow[]> {
  const rows = await signalRows('screening', [slug]);
  return rows
    .filter((r) => !r.superseded_at || r.end_reason === 'withdrawn')
    .map((r) => ({
      id: r.id,
      question_key: r.question_key,
      member_user_id: r.user_id,
      member_name: r.name,
      reason: r.reason || '',
      created_at: r.created_at,
      withdrawn_at: r.end_reason === 'withdrawn' ? r.superseded_at : null,
    }));
}

function inWindow(def: ScreeningDefinition, now = new Date()): boolean {
  return now.getTime() >= new Date(def.opensAt).getTime() && now.getTime() < new Date(def.closesAt).getTime();
}

async function govhubAddObjection(def: ScreeningDefinition, _member: CouncilMember, questionKey: string, reason: string): Promise<WriteResult> {
  if (!inWindow(def)) return { ok: false, code: 'closed' };
  const r = await writeSignal('screening', def.slug, { question_key: questionKey, reason });
  if (r.ok) return { ok: true };
  if (r.status === 409) return { ok: false, code: 'already' };
  // An expired sign-in, or Gov Hub not seating this account: say so instead of a bare server error.
  if (r.status === 401) return { ok: false, code: 'sign_in' };
  if (r.status === 403) return { ok: false, code: 'not_member' };
  throw new Error(`Gov Hub objection: ${r.status} ${String(r.data.code || '')}`);
}

async function govhubWithdrawObjection(def: ScreeningDefinition, member: CouncilMember, id: string): Promise<WriteResult> {
  const row = (await govhubRows(def.slug)).find((r) => r.id === id);
  if (!row) return { ok: false, code: 'not_found' };
  if (row.member_user_id !== member.userId) return { ok: false, code: 'not_yours' };
  if (row.withdrawn_at) return { ok: false, code: 'already_withdrawn' };
  if (!inWindow(def)) return { ok: false, code: 'closed' };
  const r = await writeSignal('screening', def.slug, { question_key: row.question_key }, 'DELETE');
  if (r.ok) return { ok: true };
  throw new Error(`Gov Hub objection withdrawal: ${r.status} ${String(r.data.code || '')}`);
}

export const screeningDeps: ScreeningDeps = {
  readSession: async () => {
    const s = await readSession();
    return s && s.userId ? { userId: s.userId, name: publicName([s.displayName, s.username]) } : null;
  },
  getDefinition: (slug) => sessionScreenings()[slug] ?? null,
  members: councilSeats,
  rows: govhubRows,
  addObjection: govhubAddObjection,
  withdrawObjection: govhubWithdrawObjection,
  allowHit: (key, max, windowMs) => allowHit(key, max, windowMs),
};

/** The deps for this request, with the council seats loaded first. */
export async function activeScreeningDeps(): Promise<ScreeningDeps> {
  await primeSessionState();
  await primeCouncilSeats();
  return screeningDeps;
}

/** For the session page (server): the same payload as GET, or null when the session has no screening. */
export async function readScreeningView(slug: string): Promise<ScreeningView | null> {
  await primeSessionState();
  const def = sessionScreenings()[slug];
  if (!def) return null;
  const deps = await activeScreeningDeps();
  const viewer = await deps.readSession().catch(() => null);
  return screeningView(def, { ...deps, rows: (s) => deps.rows(s).catch(() => []) }, viewer);
}
