import { SESSION_2026_11_16 } from '@/data/sessions/2026-11-16';
import { SESSION_2026_11_23 } from '@/data/sessions/2026-11-23';
import { SESSION_2026_11_30 } from '@/data/sessions/2026-11-30';
import { SESSION_2026_12_07 } from '@/data/sessions/2026-12-07';
import { SESSION_2026_12_14 } from '@/data/sessions/2026-12-14';
import { SESSION_2026_12_21 } from '@/data/sessions/2026-12-21';
import { SESSION_2026_12_28 } from '@/data/sessions/2026-12-28';
import { BALLOT_2026_11_16 } from '@/data/sessions/2026-11-16-ballot';
import { BALLOT_2026_11_23 } from '@/data/sessions/2026-11-23-ballot';
import { BALLOT_2026_11_30 } from '@/data/sessions/2026-11-30-ballot';
import { BALLOT_2026_12_07 } from '@/data/sessions/2026-12-07-ballot';
import { BALLOT_2026_12_14 } from '@/data/sessions/2026-12-14-ballot';
import { BALLOT_2026_12_21 } from '@/data/sessions/2026-12-21-ballot';
import { BALLOT_2026_12_28 } from '@/data/sessions/2026-12-28-ballot';
import draft_2026_12_07 from '@/data/sessions/2026-12-07-draft.json';
import draft_2026_12_14 from '@/data/sessions/2026-12-14-draft.json';
import draft_2026_12_21 from '@/data/sessions/2026-12-21-draft.json';
import draft_2026_12_28 from '@/data/sessions/2026-12-28-draft.json';
import { SCREENING_2026_11_23 } from '@/data/sessions/2026-11-23-screening';
import { SCREENING_2026_11_30 } from '@/data/sessions/2026-11-30-screening';
import type { BallotDefinition } from '@/lib/ballots/ballot-core';
import type { ScreeningDefinition } from '@/lib/screening/screening-core';
import type { SessionOccurrence } from '@/lib/sessions/session-phases';
import { resolveSession, type ResolvedSession, type SessionEntry, type SessionStateEvent } from '@/lib/sessions/session-state-core';
import { sessionStateSnapshot } from '@/lib/sessions/session-state';
import { sessionSecondsSnapshot } from '@/lib/sessions/session-seconds';

/**
 * Every listening-session occurrence, in date order. Add a new session here when its page ships: give its
 * occurrence (no draftVisibleAt), its draft questions (`draftQuestions`, from the draft JSON's ballot.questions) and its
 * ballot (no opensAt/closesAt). The host then opens the
 * review from /admin → Sessions, and the screening and the ballot follow the clock (session-state-core.ts).
 * Sessions opened in code (draftVisibleAt set, literal ballot times) keep them; the store cannot override code.
 */
export const SESSION_ENTRIES: readonly SessionEntry[] = [
  { occurrence: SESSION_2026_11_16, ballot: BALLOT_2026_11_16 },
  { occurrence: SESSION_2026_11_23, screening: SCREENING_2026_11_23, ballot: BALLOT_2026_11_23 },
  { occurrence: SESSION_2026_11_30, screening: SCREENING_2026_11_30, ballot: BALLOT_2026_11_30 },
  { occurrence: SESSION_2026_12_07, draftQuestions: draft_2026_12_07.ballot.questions, ballot: BALLOT_2026_12_07 },
  { occurrence: SESSION_2026_12_14, draftQuestions: draft_2026_12_14.ballot.questions, ballot: BALLOT_2026_12_14 },
  { occurrence: SESSION_2026_12_21, draftQuestions: draft_2026_12_21.ballot.questions, ballot: BALLOT_2026_12_21 },
  { occurrence: SESSION_2026_12_28, draftQuestions: draft_2026_12_28.ballot.questions, ballot: BALLOT_2026_12_28 },
];

export function sessionEntry(slug: string): SessionEntry | undefined {
  return SESSION_ENTRIES.find((e) => e.occurrence.slug === slug);
}

/** Every session with the store's state applied (the last loaded snapshot unless `events` is given). */
export function resolvedSessions(events: readonly SessionStateEvent[] = sessionStateSnapshot()): ResolvedSession[] {
  const seconds = sessionSecondsSnapshot();
  return SESSION_ENTRIES.map((e) => resolveSession(e, events, seconds[e.occurrence.slug]));
}

export function resolvedSession(slug: string, events: readonly SessionStateEvent[] = sessionStateSnapshot()): ResolvedSession | null {
  const entry = sessionEntry(slug);
  return entry ? resolveSession(entry, events, sessionSecondsSnapshot()[slug]) : null;
}

export function sessionOccurrences(events?: readonly SessionStateEvent[]): SessionOccurrence[] {
  return resolvedSessions(events).map((s) => s.occurrence);
}

/** Screenings by session slug: only sessions whose review has an opening time. */
export function sessionScreenings(events?: readonly SessionStateEvent[]): Record<string, ScreeningDefinition> {
  return Object.fromEntries(resolvedSessions(events).flatMap((s) => (s.screening ? [[s.screening.slug, s.screening]] : [])));
}

/** Ballots by slug: only ballots whose times are known. */
export function sessionBallots(events?: readonly SessionStateEvent[]): Record<string, BallotDefinition> {
  return Object.fromEntries(resolvedSessions(events).flatMap((s) => (s.ballot ? [[s.ballot.slug, s.ballot]] : [])));
}
