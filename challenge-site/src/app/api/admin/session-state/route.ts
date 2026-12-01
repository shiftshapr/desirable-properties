import { NextResponse } from 'next/server';
import { SESSION_ENTRIES } from '@/data/sessions/registry';
import { readSession } from '@/lib/auth-session';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { reviewTimes } from '@/lib/sessions/review-schedule';
import { phaseRows } from '@/lib/sessions/session-phases';
import {
  checkAction,
  resolveSession,
  SESSION_STATE_ACTIONS,
  type SessionStateAction,
} from '@/lib/sessions/session-state-core';
import { appendSessionState, primeSessionState } from '@/lib/sessions/session-state-store.server';

/**
 * Admin: session phase state (/admin → Sessions). GET lists every session with its current phase, its schedule and
 * the actions allowed now. POST records one action (open the review, cancel a scheduled opening, record the decision,
 * mark implementation). The session pages follow within seconds, with no release.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET() {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const events = await primeSessionState(true);
  const now = new Date();
  const sessions = SESSION_ENTRIES.map((entry) => {
    const r = resolveSession(entry, events);
    const o = r.occurrence;
    const allowed = Object.fromEntries(
      SESSION_STATE_ACTIONS.map((a) => {
        const c = checkAction(entry, events, a, now.toISOString(), now);
        return [a, c.ok ? null : c.message];
      }),
    );
    return {
      slug: o.slug,
      meetingTitle: o.meetingTitle,
      date: o.date,
      pageHref: `/events/${o.slug}`,
      phase: phaseRows(o, now).current,
      openedFrom: r.openedFrom,
      draftVisibleAt: o.draftVisibleAt ?? null,
      schedule: o.draftVisibleAt ? reviewTimes(o.draftVisibleAt) : null,
      ballot: r.ballot ? { opensAt: r.ballot.opensAt, closesAt: r.ballot.closesAt } : null,
      hasBallot: Boolean(entry.ballot),
      /** null: allowed now; otherwise why not. */
      blocked: allowed,
      events: events.filter((e) => e.slug === o.slug),
    };
  });
  return NextResponse.json({ ok: true, now: now.toISOString(), sessions }, { headers: NO_STORE });
}

export async function POST(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const slug = typeof body?.slug === 'string' ? body.slug : '';
  const action = body?.action as SessionStateAction;
  if (!slug || !SESSION_STATE_ACTIONS.includes(action)) {
    return NextResponse.json({ ok: false, message: 'slug and a valid action are required' }, { status: 400, headers: NO_STORE });
  }
  const at = typeof body?.at === 'string' && body.at ? body.at : new Date().toISOString();
  if (Number.isNaN(new Date(at).getTime())) {
    return NextResponse.json({ ok: false, message: 'That time could not be read.' }, { status: 400, headers: NO_STORE });
  }
  const note = typeof body?.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 2000) : null;
  const session = await readSession().catch(() => null);
  const by =
    (typeof body?.by === 'string' && body.by.trim().slice(0, 120)) || session?.displayName || session?.username || auth.email;
  const result = await appendSessionState({ slug, action, at, by, note, adminEmail: auth.email });
  if (!result.ok) return NextResponse.json(result, { status: result.code === 'unknown_session' ? 404 : 409, headers: NO_STORE });
  return NextResponse.json(result, { headers: NO_STORE });
}
