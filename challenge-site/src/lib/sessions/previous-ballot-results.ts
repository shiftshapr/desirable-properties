import { DP_ROUNDUP_EVENTS, type RoundupEvent } from '@/lib/dp-roundups';
import { SESSION_ENTRIES } from '@/data/sessions/registry';
import type { SessionEntry } from '@/lib/sessions/session-state-core';

export type BallotResultsRef = { slug: string; pageHref: string; heading: string };

function dayMonth(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/**
 * The ballot whose results a session reads out: its schedule entry's explicit `ballotResults`, otherwise the ballot
 * of the community session just before it, if that session has a ballot registered (SESSION_ENTRIES). So the next
 * session carries last week's results by itself, without a weekly code edit (owner, 7 Dec 2026: "this was all
 * supposed to be done automatically"). BallotResultsSummary shows nothing until the ballot is published.
 */
export function ballotResultsFor(
  event: Pick<RoundupEvent, 'date' | 'kind' | 'startsAt' | 'ballotResults'>,
  sessions: readonly Pick<RoundupEvent, 'date' | 'kind' | 'startsAt'>[] = DP_ROUNDUP_EVENTS,
  entries: readonly Pick<SessionEntry, 'occurrence' | 'ballot'>[] = SESSION_ENTRIES,
): BallotResultsRef | null {
  if (event.ballotResults) return event.ballotResults;
  if (event.kind !== 'gathering') return null;
  const start = Date.parse(event.startsAt);
  const previous = sessions
    .filter((s) => s.kind === 'gathering' && Date.parse(s.startsAt) < start)
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))[0];
  if (!previous) return null;
  const ballot = entries.find((e) => e.occurrence.date === previous.date)?.ballot;
  if (!ballot?.slug || !ballot.pagePath) return null;
  return { slug: ballot.slug, pageHref: ballot.pagePath, heading: `Results of the ${dayMonth(previous.date)} ballot` };
}
