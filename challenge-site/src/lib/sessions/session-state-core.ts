import type { BallotDefinition } from '@/lib/ballots/ballot-core';
import { screeningDefinition, type ScreeningDefinition } from '@/lib/screening/screening-core';
import { keysOnBallot, needingSecond, type SecondableQuestion, type SecondRow } from '@/lib/sessions/seconding-core';
import { pacificWallTimeToIso, reviewSchedule, reviewTimes } from '@/lib/sessions/review-schedule';
import type { PhaseEntry, SessionOccurrence } from '@/lib/sessions/session-phases';
import { SCREENING_HOURS, VOTING_PERIOD_HOURS } from '@/lib/sessions/session-rules';

/**
 * Session phase state that the host sets from /admin (Sessions tab) instead of a code change and a release.
 *
 * The code keeps what a session *is* (title, meeting times, draft, ballot questions). The store keeps what the host
 * *did*: opening the review, recording the decision, marking implementation. Everything after the opening still
 * follows the clock in review-schedule.ts: the review close, council screening, the ballot opening at the screening
 * close and its VOTING_PERIOD_HOURS close all move with the opening time, exactly as when OPENED_AT was a literal.
 *
 * A value written in code always wins over the store (sessions opened before the store existed keep working; a
 * session that sets `draftVisibleAt` in code cannot also be opened from the admin). Events are append-only; the
 * latest one of each kind counts.
 */

export const SESSION_STATE_ACTIONS = ['open_review', 'cancel_review_open', 'decision', 'implementation'] as const;
export type SessionStateAction = (typeof SESSION_STATE_ACTIONS)[number];

export type SessionStateEvent = {
  id: string;
  slug: string;
  action: SessionStateAction;
  /** When the action takes effect (the review opening time; the decision time). */
  at: string;
  /** Who did it, as shown on the session page. */
  by: string;
  note: string | null;
  /** When the row was written. Orders events of the same kind. */
  createdAt: string;
};

/** A ballot in code whose times come from the session's opening (left out until the review opens). */
export type BallotTemplate = Omit<BallotDefinition, 'opensAt' | 'closesAt'> & { opensAt?: string; closesAt?: string };

/** One session as written in code. `screening` set in code wins; otherwise it is derived from `draftQuestions`. */
export type SessionEntry = {
  occurrence: SessionOccurrence;
  screening?: ScreeningDefinition;
  /** A question with `needsSecond` goes to screening and the ballot only once seconded in the review (seconding-core.ts). */
  draftQuestions?: ReadonlyArray<SecondableQuestion>;
  ballot?: BallotTemplate;
};

export type ResolvedSession = {
  occurrence: SessionOccurrence;
  /** Null until the review has an opening time (or when the session has no draft ballot). */
  screening: ScreeningDefinition | null;
  /** Null until its times are known: a ballot is never offered before the review has opened. */
  ballot: BallotDefinition | null;
  /** Where the opening time came from: code, the admin store, or the automatic default (AUTO_OPEN_PT). */
  openedFrom: 'code' | 'store' | 'auto' | null;
};

const H = 3_600_000;
const t = (iso: string) => new Date(iso).getTime();
const latestFirst = (a: SessionStateEvent, b: SessionStateEvent) => t(b.createdAt) - t(a.createdAt);

/**
 * Owner, 6 Dec 2026: the review opens by itself. A session registered with its draft questions and no opening in code
 * or in the store opens at AUTO_OPEN_PT (Pacific) on the meeting day, the time every review so far has opened. The
 * host can still move it or cancel it from /admin before that time; a cancel stops the automatic opening.
 */
export const AUTO_OPEN_PT = '20:00'; // owner 10 Dec 2026: every phase on the hour at 8 PM PT

/** The automatic opening for a meeting date (yyyy-mm-dd, Pacific). */
export function autoOpeningAt(date: string): string {
  return pacificWallTimeToIso(date, AUTO_OPEN_PT);
}

/** Whether the host's latest open/cancel action is a cancel (that also stops the automatic opening). */
export function openingCancelled(events: readonly SessionStateEvent[]): boolean {
  const last = [...events].filter((e) => e.action === 'open_review' || e.action === 'cancel_review_open').sort(latestFirst)[0];
  return last?.action === 'cancel_review_open';
}

/** The opening in force: the latest open_review written after the latest cancel. */
export function effectiveOpening(events: readonly SessionStateEvent[]): SessionStateEvent | null {
  const sorted = [...events].sort(latestFirst);
  for (const e of sorted) {
    if (e.action === 'cancel_review_open') return null;
    if (e.action === 'open_review') return e;
  }
  return null;
}

function latest(events: readonly SessionStateEvent[], action: SessionStateAction): SessionStateEvent | null {
  return [...events].filter((e) => e.action === action).sort(latestFirst)[0] ?? null;
}

/**
 * The occurrence with the store's state applied. Code values win. With `autoOpen` (a session that has its draft
 * questions), a session with no opening in code or the store, and no cancel, opens at autoOpeningAt(date).
 */
export function applySessionState(occurrence: SessionOccurrence, events: readonly SessionStateEvent[], autoOpen = false): SessionOccurrence {
  const mine = events.filter((e) => e.slug === occurrence.slug);
  if (!mine.length && !autoOpen) return occurrence;
  let { draftVisibleAt, phaseHistory } = occurrence;
  const has = (phase: PhaseEntry['phase']) => phaseHistory.some((e) => e.phase === phase);

  const opening = effectiveOpening(mine);
  if (!draftVisibleAt && opening && !has('Community verification open')) {
    draftVisibleAt = opening.at;
    phaseHistory = [...phaseHistory, ...reviewSchedule(opening.at, opening.by)];
  } else if (!draftVisibleAt && autoOpen && !opening && !openingCancelled(mine) && !has('Community verification open')) {
    draftVisibleAt = autoOpeningAt(occurrence.date);
    phaseHistory = [...phaseHistory, ...reviewSchedule(draftVisibleAt, 'Automatic', true)];
  }
  const decision = latest(mine, 'decision');
  if (decision && !has('Decision recorded')) {
    phaseHistory = [...phaseHistory, { phase: 'Decision recorded', by: decision.by, at: decision.at, ...(decision.note ? { note: decision.note } : {}) }];
  }
  const impl = latest(mine, 'implementation');
  if (impl && !has('Implementation and follow-up')) {
    phaseHistory = [...phaseHistory, { phase: 'Implementation and follow-up', by: impl.by, at: impl.at, ...(impl.note ? { note: impl.note } : {}) }];
  }
  return { ...occurrence, draftVisibleAt, phaseHistory };
}

/** A session opens by itself only once its draft questions are registered (so there is something to review). */
export function autoOpens(entry: SessionEntry): boolean {
  return !entry.occurrence.draftVisibleAt && Boolean(entry.draftQuestions?.length);
}

/**
 * Session, screening and ballot with the store applied. Pure: the same events, seconds and time always give the same
 * result. `seconds` are the seconds given on the page during the review (undefined = not read yet: questions that wait
 * for a second are left out).
 */
export function resolveSession(
  entry: SessionEntry,
  events: readonly SessionStateEvent[],
  seconds?: readonly SecondRow[],
  now: Date = new Date(),
): ResolvedSession {
  const occurrence = applySessionState(entry.occurrence, events, autoOpens(entry));
  const mine = events.filter((e) => e.slug === entry.occurrence.slug);
  const openedFrom = entry.occurrence.draftVisibleAt ? 'code' : !occurrence.draftVisibleAt ? null : effectiveOpening(mine) ? 'store' : 'auto';
  let screening: ScreeningDefinition | null = entry.screening ?? null;
  // Questions that waited for a second and did not get one stay off screening and the ballot.
  let dropped = new Set<string>();
  if (occurrence.draftVisibleAt && needingSecond(entry.draftQuestions).length) {
    const qs = entry.draftQuestions ?? [];
    const w = { opensAt: occurrence.draftVisibleAt, closesAt: reviewTimes(occurrence.draftVisibleAt).reviewCloses };
    const keep = keysOnBallot(qs, seconds ?? [], w, now);
    dropped = new Set(qs.map((q) => `q${q.n}`).filter((k) => !keep.has(k)));
  } else if (needingSecond(entry.draftQuestions).length) {
    dropped = new Set(needingSecond(entry.draftQuestions).map((q) => `q${q.n}`));
  }
  if (!screening && occurrence.draftVisibleAt && entry.draftQuestions) {
    screening = screeningDefinition({
      slug: occurrence.slug,
      draftVisibleAt: occurrence.draftVisibleAt,
      reviewClosesAt: reviewTimes(occurrence.draftVisibleAt).reviewCloses,
      hours: SCREENING_HOURS,
      questions: entry.draftQuestions.filter((q) => !dropped.has(`q${q.n}`)),
    });
  }
  let ballot: BallotDefinition | null = null;
  if (entry.ballot) {
    const { opensAt, closesAt } = entry.ballot;
    if (opensAt && closesAt) {
      ballot = dropped.size
        ? ({ ...entry.ballot, questions: entry.ballot.questions.filter((q) => !dropped.has(q.key)) } as BallotDefinition)
        : (entry.ballot as BallotDefinition);
    }
    else if (screening) {
      // As with the literal times: the ballot opens at the screening close and runs VOTING_PERIOD_HOURS.
      ballot = {
        ...entry.ballot,
        questions: entry.ballot.questions.filter((q) => !dropped.has(q.key)),
        opensAt: screening.closesAt,
        closesAt: new Date(t(screening.closesAt) + VOTING_PERIOD_HOURS * H).toISOString(),
      };
    }
  }
  return { occurrence, screening, ballot, openedFrom };
}

/** How far back "open the review" may be dated (a click a few minutes after the email went out). */
export const OPEN_BACKDATE_MS = 15 * 60_000;

export type StateCheck = { ok: true } | { ok: false; code: string; message: string };

/**
 * Whether an admin action is allowed now. The guards keep the clock honest: once a review has opened, its opening
 * (and so the review close, screening and vote) cannot be moved from the admin; only a scheduled opening that has
 * not happened yet can be changed or cancelled.
 */
export function checkAction(
  entry: SessionEntry,
  events: readonly SessionStateEvent[],
  action: SessionStateAction,
  at: string,
  now: Date,
): StateCheck {
  const mine = events.filter((e) => e.slug === entry.occurrence.slug);
  const resolved = applySessionState(entry.occurrence, mine, autoOpens(entry));
  // The opening in force, store or automatic (the automatic one counts until the host cancels it).
  const openingAt = effectiveOpening(mine)?.at ?? (resolved.draftVisibleAt && !entry.occurrence.draftVisibleAt ? resolved.draftVisibleAt : null);
  const atMs = t(at);
  if (Number.isNaN(atMs)) return { ok: false, code: 'bad_time', message: 'That time could not be read.' };
  switch (action) {
    case 'open_review':
      if (entry.occurrence.draftVisibleAt) {
        return { ok: false, code: 'set_in_code', message: 'This session’s opening is set in code (draftVisibleAt), so it cannot be changed here.' };
      }
      if (openingAt && t(openingAt) <= now.getTime()) {
        return { ok: false, code: 'already_open', message: 'The review is already open. Its opening, and so the whole schedule, can no longer be moved.' };
      }
      if (atMs < now.getTime() - OPEN_BACKDATE_MS) {
        return { ok: false, code: 'too_early', message: 'The opening can be at most 15 minutes in the past.' };
      }
      return { ok: true };
    case 'cancel_review_open':
      if (!openingAt) return { ok: false, code: 'not_scheduled', message: 'No opening is scheduled.' };
      if (t(openingAt) <= now.getTime()) return { ok: false, code: 'already_open', message: 'The review is already open; it cannot be cancelled.' };
      return { ok: true };
    case 'decision':
      if (!resolved.draftVisibleAt) return { ok: false, code: 'not_open', message: 'The review has not opened yet.' };
      if (entry.occurrence.phaseHistory.some((e) => e.phase === 'Decision recorded')) {
        return { ok: false, code: 'set_in_code', message: 'This session’s decision is recorded in code.' };
      }
      if (atMs > now.getTime()) return { ok: false, code: 'future', message: 'A decision cannot be dated in the future.' };
      return { ok: true };
    case 'implementation':
      if (!resolved.phaseHistory.some((e) => e.phase === 'Decision recorded')) {
        return { ok: false, code: 'no_decision', message: 'Record the decision first.' };
      }
      if (entry.occurrence.phaseHistory.some((e) => e.phase === 'Implementation and follow-up')) {
        return { ok: false, code: 'set_in_code', message: 'Implementation is recorded in code for this session.' };
      }
      if (atMs > now.getTime()) return { ok: false, code: 'future', message: 'Implementation cannot be dated in the future.' };
      return { ok: true };
  }
}
