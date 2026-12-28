import { currentSession, type CurrentSession } from '@/lib/current-session';
import { resolvedSessions } from '@/data/sessions/registry';
import { sessionWeekLabel } from '@/lib/sessions/session-labels';
import { phaseRows, type SessionOccurrence } from '@/lib/sessions/session-phases';
import type { ThisWeekTone } from '@/lib/this-week-tones';

export { THIS_WEEK_TONE_CLASSES, type ThisWeekTone } from '@/lib/this-week-tones';

/**
 * Where the weekly loop stands right now, in words a newcomer understands: the header's "This week" tag, the home
 * page card and the /this-week hub all read this (Daveed, 19 Dec 2026: newcomer navigation). It follows the same
 * current-session rule as the rest of the site (src/lib/current-session.ts) and the session's phases
 * (src/lib/sessions/session-phases.ts); it adds no state of its own.
 */

export type ThisWeekStepKey = 'meeting' | 'review' | 'screen' | 'vote' | 'results';
export type ThisWeekStep = { key: ThisWeekStepKey; label: string; state: 'done' | 'current' | 'upcoming' };

export type ThisWeekStatus = {
  tone: ThisWeekTone;
  /** Short tag for the header: "Vote open · 2 days", "Meets Mon 21 Dec". */
  tag: string;
  /** Card eyebrow: "This week · voting is open"; a week that is over gives its dates ("December 21–27 · the vote has closed"). */
  eyebrow: string;
  headline: string;
  /** One sentence on what to do now. */
  detail: string;
  ctaLabel: string;
  ctaHref: string;
  /** ISO time the current step ends (meeting start, vote close), for a countdown. */
  until: string | null;
  steps: ThisWeekStep[];
  session: CurrentSession;
};

type BallotWindow = { pagePath: string; opensAt?: string; closesAt?: string };
type SessionWithBallot = { occurrence: SessionOccurrence; ballot?: BallotWindow | null };

const STEP_LABELS: Record<ThisWeekStepKey, string> = {
  meeting: 'Monday meeting',
  review: 'Check the record',
  screen: 'Council screening',
  vote: 'Vote',
  results: 'Results',
};
const STEP_ORDER: ThisWeekStepKey[] = ['meeting', 'review', 'screen', 'vote', 'results'];

function steps(current: ThisWeekStepKey): ThisWeekStep[] {
  const at = STEP_ORDER.indexOf(current);
  return STEP_ORDER.map((key, i) => ({ key, label: STEP_LABELS[key], state: i < at ? 'done' : i === at ? 'current' : 'upcoming' }));
}

/** "2 days", "5 hours", "40 minutes" until `iso`. */
export function timeLeft(iso: string, now: Date): string {
  const ms = Date.parse(iso) - now.getTime();
  if (ms <= 0) return 'closing';
  const hours = ms / 3_600_000;
  if (hours >= 36) return `${Math.round(hours / 24)} days`;
  if (hours >= 1.5) return `${Math.round(hours)} hours`;
  if (hours >= 1) return '1 hour';
  return `${Math.max(1, Math.round(ms / 60_000))} minutes`;
}

/** "Mon 21 Dec" in Pacific time (sessions are scheduled in Pacific). */
function shortDay(iso: string): string {
  const d = new Date(iso);
  const weekday = d.toLocaleString('en-US', { weekday: 'short', timeZone: 'America/Los_Angeles' });
  const day = d.toLocaleString('en-US', { day: 'numeric', timeZone: 'America/Los_Angeles' });
  const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'America/Los_Angeles' });
  return `${weekday} ${day} ${month}`;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The Pacific clock at `d` as a number, so two moments a week apart compare by the clock across a daylight saving change. */
function pacificClock(d: Date): number {
  return Date.parse(`${d.toLocaleString('sv-SE', { timeZone: 'America/Los_Angeles' }).replace(' ', 'T')}Z`);
}

/**
 * True once the next Monday's meeting time has come: `session` is then last week's. The page can still be on it,
 * because the new session takes over only when its own page is released, after its meeting (Daveed, 28 Dec 2026).
 */
function weekIsOver(session: CurrentSession, now: Date): boolean {
  return pacificClock(now) - pacificClock(new Date(session.startsAt)) >= WEEK_MS;
}

function sessionFor(href: string, sessions: readonly SessionWithBallot[]): SessionWithBallot | undefined {
  return sessions.find((s) => s.ballot?.pagePath === href || `/events/${s.occurrence.slug}` === href);
}

/** Pure: the status for a given current session and its resolved session data. */
export function thisWeekFrom(session: CurrentSession, resolved: SessionWithBallot | undefined, now: Date): ThisWeekStatus {
  const title = session.meetingTitle ?? session.title;
  const base = { session, headline: title };
  const t = now.getTime();
  const starts = Date.parse(session.startsAt);

  if (t < starts) {
    return {
      ...base,
      tone: 'meeting',
      tag: `Meets ${shortDay(session.startsAt)}`,
      eyebrow: 'Next session',
      detail: 'Everyone is welcome, first-timers too. Come to listen, or bring a question.',
      ctaLabel: 'See the session',
      ctaHref: session.href,
      until: session.startsAt,
      steps: steps('meeting'),
    };
  }
  if (session.upcoming) {
    return {
      ...base,
      tone: 'live',
      tag: 'Live now',
      eyebrow: 'Happening now',
      detail: 'The session is on. Join from the session page.',
      ctaLabel: 'Join the session',
      ctaHref: session.href,
      until: null,
      steps: steps('meeting'),
    };
  }

  const phase = resolved ? phaseRows(resolved.occurrence, now).current : null;
  const ballot = resolved?.ballot;
  const closes = ballot?.closesAt;
  const voteOpen = Boolean(closes && ballot?.opensAt && Date.parse(ballot.opensAt) <= t && t < Date.parse(closes));

  if (voteOpen && closes) {
    return {
      ...base,
      tone: 'vote',
      tag: `Vote open · ${timeLeft(closes, now)}`,
      eyebrow: 'This week · voting is open',
      detail: 'Read the options from the session and cast your vote. Voting closes at 8 PM Pacific.',
      ctaLabel: 'Vote now',
      ctaHref: `${session.href}#vote`,
      until: closes,
      steps: steps('vote'),
    };
  }
  if (phase === 'Decision recorded' || phase === 'Implementation and follow-up' || (closes && t >= Date.parse(closes))) {
    const over = weekIsOver(session, now);
    return {
      ...base,
      tone: 'results',
      tag: 'Results in',
      eyebrow: `${over ? sessionWeekLabel(session.date) : 'This week'} · the vote has closed`,
      detail: over
        ? 'See how the vote came out. The results are on the session page.'
        : 'See what passed. The results are read out at the next Monday session.',
      ctaLabel: 'See the results',
      ctaHref: `${session.href}#vote`,
      until: null,
      steps: steps('results'),
    };
  }
  if (phase === 'Council screening' || phase === 'Community verification closed' || phase === 'Ready for voting') {
    return {
      ...base,
      tone: 'screen',
      tag: 'Vote opens soon',
      eyebrow: 'This week · the ballot is being prepared',
      detail: 'The council is screening the draft ballot. The vote opens next.',
      ctaLabel: 'See the draft ballot',
      ctaHref: `${session.href}#draft-ballot`,
      until: ballot?.opensAt ?? null,
      steps: steps('screen'),
    };
  }
  if (phase === 'Community verification open') {
    return {
      ...base,
      tone: 'review',
      tag: 'Check the record',
      eyebrow: 'This week · checking the record',
      detail: 'Read the meeting draft, send corrections, and second proposals that need one.',
      ctaLabel: 'Check the record',
      ctaHref: `${session.href}#draft`,
      until: null,
      steps: steps('review'),
    };
  }
  return {
    ...base,
    tone: 'review',
    tag: 'Draft coming',
    eyebrow: 'This week · after the meeting',
    detail: 'The record and the draft ballot from Monday are being prepared.',
    ctaLabel: 'See the session',
    ctaHref: session.href,
    until: null,
    steps: steps('review'),
  };
}

/** The status now, from the site's own session data. Never throws: a broken store falls back to the session alone. */
export function thisWeek(now = new Date()): ThisWeekStatus {
  const session = currentSession(now);
  let resolved: SessionWithBallot | undefined;
  try {
    resolved = sessionFor(session.href, resolvedSessions());
  } catch {
    resolved = undefined;
  }
  return thisWeekFrom(session, resolved, now);
}
