import 'server-only';
import { publicName } from '@/lib/public-name';
import { readSession } from '@/lib/auth-session';
import { SESSION_ENTRIES, resolvedSession, sessionEntry } from '@/data/sessions/registry';
import { signalRows, writeSignal } from '@/lib/pad-votes/govhub.server';
import { allowHit } from '@/lib/listening/rate-limit.server';
import { reviewTimes } from '@/lib/sessions/review-schedule';
import {
  needingSecond,
  secondingView,
  questionKey,
  windowState,
  type SecondingView,
  type SecondingWindow,
  type SecondRow,
} from '@/lib/sessions/seconding-core';
import { secondsLoadedAt, sessionSecondsSnapshot, setSessionSecondsSnapshot } from '@/lib/sessions/session-seconds';

/**
 * Seconds given on the session page during verification: Gov Hub signals (pad_kind session_second, pad_ref = the
 * session slug, question_key = q2…), read through the admin signal-rows proxy as the screening objections are. The
 * site applies the rules (window, proposer, one per person) in seconding-core.ts.
 */
const TTL_MS = 15_000;

/** Sessions with a question that waits for a second. */
function secondingSlugs(): string[] {
  return SESSION_ENTRIES.filter((e) => needingSecond(e.draftQuestions).length).map((e) => e.occurrence.slug);
}

async function readRows(slug: string): Promise<SecondRow[]> {
  const rows = await signalRows('session_second', [slug]);
  return rows
    .filter((r) => r.pad_ref === slug && r.kind === 'second')
    .map((r) => ({
      id: r.id,
      questionKey: r.question_key,
      userId: r.user_id,
      name: r.name,
      createdAt: r.created_at,
      endedAt: r.superseded_at,
    }));
}

/** Load the seconds of every session that has a question waiting for one. Keeps the last read on a Gov Hub error. */
export async function primeSessionSeconds(force = false): Promise<void> {
  await Promise.all(
    secondingSlugs().map(async (slug) => {
      if (!force && Date.now() - (secondsLoadedAt.get(slug) ?? 0) < TTL_MS) return;
      try {
        setSessionSecondsSnapshot(slug, await readRows(slug));
        secondsLoadedAt.set(slug, Date.now());
      } catch (err) {
        console.error('[seconds] Gov Hub unreadable; keeping the last read:', slug, err instanceof Error ? err.message : err);
      }
    }),
  );
}

/**
 * True when the seconds this session's ballot depends on have been read after its review closed, so the ballot's
 * question list is final. Sessions without a question waiting for a second are always ready.
 */
export function secondsFinal(slug: string): boolean {
  const entry = sessionEntry(slug);
  if (!entry || !needingSecond(entry.draftQuestions).length) return true;
  const w = secondingWindowFor(slug);
  const at = secondsLoadedAt.get(slug);
  return !!w && !!at && at >= new Date(w.closesAt).getTime() && sessionSecondsSnapshot()[slug] !== undefined;
}

export function secondingWindowFor(slug: string): SecondingWindow | null {
  const visible = resolvedSession(slug)?.occurrence.draftVisibleAt;
  return visible ? { opensAt: new Date(visible).toISOString(), closesAt: reviewTimes(visible).reviewCloses } : null;
}

async function viewer(): Promise<{ userId: string; name: string | null } | null> {
  const s = await readSession().catch(() => null);
  return s && s.userId ? { userId: s.userId, name: publicName([s.displayName, s.username]) } : null;
}

/** The page's (and GET's) view, or null when the session has nothing waiting for a second or its review has not opened. */
export async function readSecondingView(slug: string): Promise<SecondingView | null> {
  const entry = sessionEntry(slug);
  const qs = needingSecond(entry?.draftQuestions);
  const w = secondingWindowFor(slug);
  if (!entry || !qs.length || !w) return null;
  await primeSessionSeconds();
  return secondingView(slug, entry.draftQuestions ?? [], sessionSecondsSnapshot()[slug] ?? [], w, await viewer());
}

export type SecondResult = { ok: true; view: SecondingView } | { ok: false; status: number; code: string; error: string };

/** Second a question (on) or withdraw the viewer's own second (off), while the review is open. */
export async function setSecond(slug: string, key: string, on: boolean): Promise<SecondResult> {
  const entry = sessionEntry(slug);
  const q = needingSecond(entry?.draftQuestions).find((x) => questionKey(x.n) === key);
  const w = secondingWindowFor(slug);
  if (!entry || !w) return { ok: false, status: 404, code: 'not_found', error: 'This session has no review open.' };
  if (!q) return { ok: false, status: 400, code: 'unknown_question', error: 'That question does not need a second.' };
  if (windowState(w, new Date()) !== 'open') {
    return { ok: false, status: 409, code: 'closed', error: 'Seconds are taken only while the community review is open.' };
  }
  const me = await viewer();
  if (!me) return { ok: false, status: 401, code: 'sign_in', error: 'Sign in first.' };
  if (on && me.name && q.proposer && me.name.trim().toLowerCase() === q.proposer.trim().toLowerCase()) {
    return { ok: false, status: 403, code: 'own_proposal', error: 'A proposal needs a second from another participant.' };
  }
  if (!allowHit(`second-write:${me.userId}`, 20, 60_000)) {
    return { ok: false, status: 429, code: 'rate', error: 'Too many changes. Wait a minute and try again.' };
  }
  const r = await writeSignal('session_second', slug, { question_key: key }, on ? 'POST' : 'DELETE');
  if (!r.ok) {
    if (r.status === 401) return { ok: false, status: 401, code: 'sign_in', error: 'Your sign-in has expired. Sign in again.' };
    return { ok: false, status: 503, code: 'unavailable', error: 'The vote store did not answer, so nothing was saved. Try again.' };
  }
  await primeSessionSeconds(true);
  return { ok: true, view: secondingView(slug, entry.draftQuestions ?? [], sessionSecondsSnapshot()[slug] ?? [], w, me) };
}
