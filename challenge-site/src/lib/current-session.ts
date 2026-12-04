import { DP_ROUNDUP_EVENTS, roundupDateLabel, type RoundupEvent } from '@/lib/dp-roundups';
import { REVIEW_WINDOW_HOURS } from '@/lib/sessions/session-rules';
import { SESSION_ENTRIES, sessionBallots } from '@/data/sessions/registry';

/**
 * The current community session is the session whose weekly cycle (meeting, review, council screening, voting,
 * results) is still running. Rule (Daveed, 3 Dec 2026): a session stays current until its ballot results have been
 * put into the upcoming meeting's session (that session's `ballotResults` in DP_ROUNDUP_EVENTS names this session's
 * page), and never before its ballot has closed.
 * 1. the latest session that has started and whose cycle has not ended. A session with a ballot (registered in
 *    SESSION_ENTRIES, with or without times yet) ends its cycle once its ballot has closed AND a later session carries
 *    its results. A session with no ballot ends its cycle SESSION_GRACE_MS (48 hours) after its meeting ends. When
 *    the next meeting starts, that meeting is current (it is the latest started session with an open cycle);
 * 2. otherwise the earliest session that has not started yet (the next meeting);
 * 3. otherwise the most recent one.
 * Until 3 Dec 2026 a ballot that had not opened yet (one waiting on council screening) did not hold the session, so
 * from 48 hours after the meeting until the screening closed the menu pointed at the next week's session (25-27 Nov
 * and 2-3 Dec). Do not bring that back.
 * Ballots come from sessionBallots(), matched to a session by pagePath === pageHref. An early stop recorded in the
 * dp_ballot table is not consulted here; the switch happens at the definition's closesAt.
 *
 * Source: the `gathering` entries in DP_ROUNDUP_EVENTS (src/lib/dp-roundups.ts). To announce the next
 * session, add one entry there (kind 'gathering', its startsAt/endsAt, and pageHref once it has a page);
 * the menu, the front page and /events follow. V1 DP Roundups and the launch are never "current".
 */
export type CurrentSession = {
  /** Series title (unchanged: menus and emails use it). */
  title: string;
  /** What this meeting is about, when set ("Meeting agreements: how we decide"). */
  meetingTitle: string | null;
  date: string;
  /** "Monday, November 16, 2026" */
  dateLabel: string;
  /** "10:00 a.m. Pacific" */
  startLabel: string;
  /** ISO 8601 start, for showing it in the reader's own zone. */
  startsAt: string;
  /** The session page, or its /roundups/<date> page until it has one. */
  href: string;
  /** Session chat on the session page, when the page has one. */
  chatHref: string | null;
  /** One line on what the session page holds. */
  pageContents: string | null;
  lumaUrl: string;
  /** True until the session ends; false once it has ended (still current while its ballot is open, or the most recent). */
  upcoming: boolean;
};

function communitySessions(): RoundupEvent[] {
  return DP_ROUNDUP_EVENTS.filter((event) => event.kind === 'gathering').sort(
    (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
  );
}

/** "10:00 a.m. Pacific" from a session start. */
export function pacificStartLabel(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Los_Angeles',
  }).formatToParts(new Date(iso));
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const pm = (parts.find((p) => p.type === 'dayPeriod')?.value ?? '').toUpperCase().startsWith('P');
  return `${hour}:${minute} ${pm ? 'p.m.' : 'a.m.'} Pacific`;
}

type BallotWindow = { pagePath: string; opensAt?: string; closesAt: string };

/** Session pages that have a ballot registered (in SESSION_ENTRIES), with or without times yet. */
function registeredBallotPaths(): string[] {
  return SESSION_ENTRIES.flatMap((e) => (e.ballot?.pagePath ? [e.ballot.pagePath] : []));
}

/** How long a session stays current after it ends when it has no ballot: the correction window (REVIEW_WINDOW_HOURS). */
export const SESSION_GRACE_MS = REVIEW_WINDOW_HOURS * 60 * 60 * 1000;

/** True while a started session's cycle is still running at `t` (see currentSession). */
export function sessionCycleOpen(
  event: RoundupEvent,
  sessions: readonly RoundupEvent[],
  t: number,
  ballots: readonly BallotWindow[],
  pendingBallotPaths: readonly string[],
): boolean {
  const page = event.pageHref;
  const ballot = page ? ballots.find((b) => b.pagePath === page) : undefined;
  const hasBallot = Boolean(ballot) || Boolean(page && pendingBallotPaths.includes(page));
  if (!hasBallot) return t < Date.parse(event.endsAt) + SESSION_GRACE_MS;
  if (ballot && t < Date.parse(ballot.closesAt)) return true;
  const start = Date.parse(event.startsAt);
  const later = sessions.filter((s) => Date.parse(s.startsAt) > start);
  // Voting has closed and the results are on a later session: the cycle is over.
  if (ballot && later.some((s) => s.ballotResults?.pageHref === page)) return false;
  // Results not carried yet, or the ballot has no times yet: hold, at most until the next meeting starts.
  const next = later.reduce<RoundupEvent | undefined>((a, s) => (!a || Date.parse(s.startsAt) < Date.parse(a.startsAt) ? s : a), undefined);
  return !next || t < Date.parse(next.startsAt);
}

/** The latest started session whose cycle (review, screening, voting, results) has not ended yet, if any. */
export function sessionWithOpenBallot(
  sessions: readonly RoundupEvent[],
  now: Date,
  ballots: readonly BallotWindow[] = Object.values(sessionBallots()),
  pendingBallotPaths: readonly string[] = registeredBallotPaths(),
): RoundupEvent | undefined {
  const t = now.getTime();
  return [...sessions].reverse().find((event) =>
    Date.parse(event.startsAt) <= t && sessionCycleOpen(event, sessions, t, ballots, pendingBallotPaths));
}

export function currentSession(
  now = new Date(),
  options: { sessions?: readonly RoundupEvent[]; ballots?: readonly BallotWindow[]; pendingBallotPaths?: readonly string[] } = {},
): CurrentSession {
  const sessions = options.sessions ?? communitySessions();
  if (!sessions.length) throw new Error('current-session: no community session in DP_ROUNDUP_EVENTS');
  const active = sessionWithOpenBallot(sessions, now, options.ballots, options.pendingBallotPaths);
  const next = sessions.find((event) => Date.parse(event.startsAt) > now.getTime());
  const event = active ?? next ?? sessions[sessions.length - 1];
  const href = event.pageHref ?? event.href;
  return {
    title: event.title,
    meetingTitle: event.meetingTitle,
    date: event.date,
    dateLabel: roundupDateLabel(event.startsAt),
    startLabel: pacificStartLabel(event.startsAt),
    startsAt: event.startsAt,
    href,
    chatHref: event.pageHref && event.chatAnchor ? `${event.pageHref}#${event.chatAnchor}` : null,
    pageContents: event.pageContents,
    lumaUrl: event.lumaUrl,
    upcoming: Date.parse(event.endsAt) > now.getTime(),
  };
}
