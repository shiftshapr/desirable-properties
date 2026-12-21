import 'server-only';
import workflowJson from '@/data/workflows/dp-weekly-cycle.json';
import lumaEventsJson from '@/data/sessions/luma-events.json';
import { SESSION_ENTRIES, resolvedSessions } from '@/data/sessions/registry';
import { DP_ROUNDUP_EVENTS } from '@/lib/dp-roundups';
import { loadBallotHistory } from '@/lib/ballots/ballot-history.server';
import { reviewTimes } from '@/lib/sessions/review-schedule';
import { listSessionPlan } from '@/lib/sessions/session-plan-store.server';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { getSessionVideo } from '@/lib/sessions/session-video-store.server';
import {
  atZoned,
  coveredSteps,
  cycleDateList,
  cycleSummary,
  evaluateCycle,
  type SiteFact,
  type WorkflowDefinition,
} from '@/lib/workflows/cycle-core';
import { listWorkflowEvents } from '@/lib/workflows/workflow-events-store.server';

/** The DP weekly cycle: the workflow definition plus where the DP site finds each anchor and site fact. */
export const DP_WEEKLY_CYCLE = workflowJson as unknown as WorkflowDefinition;

const MIN = 60_000;

/** Luma pages of upcoming sessions (copied from the project's Luma events list; extend when new events are made). */
const LUMA_EVENTS = lumaEventsJson as Array<{ date: string; title: string; url: string }>;

function lumaUrl(date: string): string | null {
  const ev = LUMA_EVENTS.find((e) => e.date === date);
  if (ev) return ev.url;
  const r = DP_ROUNDUP_EVENTS.find((e) => e.date === date) as { lumaUrl?: string } | undefined;
  return r?.lumaUrl || null;
}

export type CycleLink = { label: string; href: string };

/** Last https link a step's run events carry (e.g. the Google Slides deck), if any. */
function eventLink(evs: ReadonlyArray<{ step: string; at: string; detail?: string | null }>, step: string): string | null {
  const hits = evs
    .filter((e) => e.step === step && e.detail && /https?:\/\//.test(e.detail))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const m = hits.length ? /https?:\/\/[^\s,;)]+/.exec(hits[hits.length - 1].detail as string) : null;
  return m ? m[0] : null;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function pacificToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now);
}

/** Every community-session Monday the site knows, plus each later week up to next Monday. */
export function cycleDates(now = new Date()): string[] {
  const known = [
    ...SESSION_ENTRIES.map((e) => e.occurrence.date),
    ...DP_ROUNDUP_EVENTS.filter((e) => e.kind === 'gathering').map((e) => e.date),
  ];
  return cycleDateList(known, pacificToday(now));
}

/** The cycle running now: the latest meeting date on or before today (Pacific). */
export function currentCycleDate(now = new Date()): string {
  const today = pacificToday(now);
  const all = cycleDates(now);
  const past = all.filter((d) => d <= today);
  return past[past.length - 1] ?? all[0];
}

function meetingTimes(date: string, heldFrom?: string, heldTo?: string) {
  const ev = DP_ROUNDUP_EVENTS.find((e) => e.date === date && e.kind === 'gathering') as { startsAt?: string; endsAt?: string } | undefined;
  const start = heldFrom ?? (ev?.startsAt ? new Date(ev.startsAt).toISOString() : `${date}T18:00:00.000Z`);
  const end = heldTo ?? (ev?.endsAt ? new Date(ev.endsAt).toISOString() : new Date(Date.parse(start) + 90 * MIN).toISOString());
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

/** Planned review opening when the host has not opened it: the meeting day, 8 PM Pacific (the phase clock). */
function plannedReviewOpen(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(atZoned(y, m, d, 20, 0, 'America/Los_Angeles')).toISOString();
}

export async function loadDpCycle(date: string, now = new Date()) {
  const events = await primeSessionState(true);
  const sessions = resolvedSessions(events);
  const here = sessions.find((s) => s.occurrence.date === date) ?? null;
  const prev = [...sessions].filter((s) => s.occurrence.date < date && s.ballot).sort((a, b) => (a.occurrence.date < b.occurrence.date ? 1 : -1))[0] ?? null;
  const nextDate = addDays(date, 7);

  const [history, plan, video, runEvents] = await Promise.all([
    loadBallotHistory().catch(() => null),
    listSessionPlan().catch(() => null),
    here ? getSessionVideo(here.occurrence.slug).catch(() => undefined) : Promise.resolve(null),
    listWorkflowEvents(DP_WEEKLY_CYCLE.id, date).catch(() => null),
  ]);
  const ballotOf = (slug?: string) => (slug && history ? history.find((h) => h.slug === slug) ?? null : null);

  const meeting = meetingTimes(date, here?.occurrence.heldFrom, here?.occurrence.heldTo);
  const nextMeeting = meetingTimes(nextDate);
  const opened = here?.occurrence.draftVisibleAt ?? null;
  const reviewOpen = opened ?? plannedReviewOpen(date);
  const times = reviewTimes(reviewOpen);
  const thisBallot = ballotOf(here?.ballot?.slug);
  const prevBallot = ballotOf(prev?.ballot?.slug);

  const anchors: Record<string, string | null> = {
    prevVoteClose: prevBallot?.closesAt ?? prev?.ballot?.closesAt ?? null,
    meetingStart: meeting.start,
    meetingEnd: meeting.end,
    reviewOpen,
    reviewClose: times.reviewCloses,
    ballotOpen: here?.ballot?.opensAt ?? times.screeningCloses,
    voteClose: thisBallot?.closesAt ?? here?.ballot?.closesAt ?? times.votingCloses,
    nextMeetingStart: nextMeeting.start,
  };

  const planRow = (d: string) => (plan ? plan.find((r) => r.date === d) ?? null : undefined);
  const subjectFact = (d: string): SiteFact => {
    const row = planRow(d);
    if (row === undefined) return null;
    return row?.status === 'confirmed'
      ? { done: true, at: row.updatedAt, detail: `"${row.subject}" (${row.source})` }
      : { done: false, detail: row ? `"${row.subject}" is ${row.status}, not confirmed` : 'No subject in the plan' };
  };
  const published = (b: typeof thisBallot, label: string): SiteFact =>
    history === null
      ? null
      : b?.publishedAt
        ? { done: true, at: b.publishedAt, detail: `${label} published` }
        : { done: false, detail: b ? `Status: ${b.status}` : 'No ballot' };

  const facts: Record<string, SiteFact> = {
    'prev-results-published': prev ? published(prevBallot, prev.occurrence.date) : { done: false, detail: 'No earlier ballot' },
    'subject-confirmed': subjectFact(date),
    'session-registered': here ? { done: true, at: null, detail: `/events/${here.occurrence.slug}` } : { done: false, detail: 'Not on this site yet' },
    'video-on-page':
      video === undefined ? null : video ? { done: true, at: video.updatedAt, detail: `youtu.be/${video.youtubeId}` } : { done: false },
    'review-opened':
      opened && Date.parse(opened) <= now.getTime()
        ? { done: true, at: opened, detail: here?.openedFrom === 'store' ? 'Opened from /admin' : 'Opened in code' }
        : { done: false, detail: opened ? 'Scheduled' : 'Not opened yet' },
    'results-published': here?.ballot ? published(thisBallot, 'This ballot') : { done: false, detail: 'No ballot yet' },
    'next-subject-confirmed': subjectFact(nextDate),
  };

  const evs = runEvents ?? [];
  const rows = evaluateCycle({ definition: DP_WEEKLY_CYCLE, cycle: date, anchors, facts, events: evs, covered: coveredSteps(evs), now });
  const reporters = [...new Set(evs.map((e) => e.source))];
  const lastReport = evs.length ? evs.reduce((a, e) => (Date.parse(e.at) > Date.parse(a) ? e.at : a), evs[0].at) : null;

  const slug = here?.occurrence.slug ?? `listening-${date}`;
  const links: CycleLink[] = [];
  const add = (label: string, href: string | null | undefined) => {
    if (href) links.push({ label, href });
  };
  add('Session page', `/events/${slug}`);
  add('Luma (this session)', lumaUrl(date));
  add(`Luma (next session, ${nextDate.slice(5)})`, lumaUrl(nextDate));
  add('Deck', eventLink(evs, 'deck-built'));
  add('Session video', video ? `https://youtu.be/${video.youtubeId}` : null);
  add('Book club pad', `/pads/book-club?m=${date}`);
  add('Next deck', eventLink(evs, 'next-deck-built'));
  add('Session phases (admin)', '/admin?tab=sessions');

  return {
    links,
    workflow: { id: DP_WEEKLY_CYCLE.id, title: DP_WEEKLY_CYCLE.title, phases: DP_WEEKLY_CYCLE.phases, anchorLabels: DP_WEEKLY_CYCLE.anchors },
    cycle: date,
    now: now.toISOString(),
    session: here
      ? { slug: here.occurrence.slug, meetingTitle: here.occurrence.meetingTitle, pageHref: `/events/${here.occurrence.slug}` }
      : null,
    anchors,
    anchorsPlanned: { reviewOpen: !opened },
    rows,
    summary: cycleSummary(rows),
    reporting: { events: runEvents === null ? null : evs.length, reporters, lastReport },
    cycles: cycleDates(),
  };
}
