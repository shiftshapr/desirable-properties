import 'server-only';
import { cache } from 'react';
import { BOOK_CLUB } from '@/data/book-club';
import deadlinesFile from '@/data/calendar-deadlines.json';
import decksFile from '@/data/meeting-decks.json';
import planSeed from '@/data/session-plan.json';
import { SESSION_RECORDS } from '@/data/sessions/records';
import { resolvedSessions } from '@/data/sessions/registry';
import metaGovTranscript from '@/data/meta-governance-2026-11-16-transcript.json';
import { loadBallotHistory } from '@/lib/ballots/ballot-history.server';
import { DP_ROUNDUP_EVENTS } from '@/lib/dp-roundups';
import { buildCalendarItems, pacificDate, type CalendarItem, type DeadlineInput, type MeetingInput, type PlannedInput, type SessionInput } from '@/lib/calendar/calendar-core';

const DECKS = decksFile.decks as Record<string, string>;
import { listIntroductions } from '@/lib/introductions-store.server';
import { fold, type SearchDoc } from '@/lib/calendar/transcript-search-core';
import { listSessionPlan } from '@/lib/sessions/session-plan-store.server';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { getSessionVideo } from '@/lib/sessions/session-video-store.server';

/** Gathers /calendar's inputs from the existing stores. Each source failing on its own leaves the rest standing. */

async function planRows(): Promise<PlannedInput[]> {
  const live = await listSessionPlan().catch(() => null);
  if (live) return live.flatMap((r) => (r.date ? [{ date: r.date, subject: r.subject, status: r.status }] : []));
  return (planSeed.sessions ?? []).map((s) => ({ date: s.date, subject: s.subject, status: s.status }));
}

async function loadItems(): Promise<CalendarItem[]> {
  await primeSessionState().catch(() => []);
  const [history, plan] = await Promise.all([loadBallotHistory().catch(() => []), planRows()]);
  const historyBySlug = new Map(history.map((h) => [h.slug, h]));
  const planByDate = new Map(plan.map((p) => [p.date, p]));
  const sessions: SessionInput[] = await Promise.all(
    resolvedSessions().map(async (s) => {
      const o = s.occurrence;
      const rec = SESSION_RECORDS[o.slug];
      const video = await getSessionVideo(o.slug).catch(() => null);
      const h = s.ballot ? historyBySlug.get(s.ballot.slug) : undefined;
      const planned = planByDate.get(pacificDate(o.heldFrom));
      return {
        slug: o.slug,
        title: o.title,
        meetingTitle: o.meetingTitle,
        heldFrom: o.heldFrom,
        heldTo: o.heldTo,
        subject: planned?.status === 'confirmed' ? planned.subject : null,
        lumaUrl: rec?.record.lumaUrl || null,
        pagePath: s.ballot?.pagePath ?? `/events/${o.slug}`,
        hasTranscript: Boolean(rec) || o.slug === 'meta-governance-2026-11-16',
        videoUrl: video ? `https://www.youtube.com/watch?v=${video.youtubeId}` : null,
        deckUrl: DECKS[o.date] ?? null,
        review: s.screening ? { opensAt: s.screening.opensAt, closesAt: s.screening.windowStartsAt } : null,
        screening: s.screening ? { opensAt: s.screening.windowStartsAt, closesAt: s.screening.closesAt } : null,
        ballot: s.ballot
          ? { slug: s.ballot.slug, opensAt: s.ballot.opensAt, closesAt: h?.closesAt ?? s.ballot.closesAt, published: h?.status === 'published' }
          : null,
      };
    }),
  );
  // Every gathering of the year in dp-roundups.ts (DP Roundups from 28 Sep, the V1 launch); registry sessions win.
  const meetings: MeetingInput[] = DP_ROUNDUP_EVENTS.map((e) => ({
    date: e.date,
    start: e.startsAt,
    end: e.endsAt,
    title: e.meetingTitle ?? e.focus,
    subtitle: e.kind === 'roundup' ? 'DP Roundup' : e.kind === 'launch' ? 'Version 1.0 launch' : e.seriesTitle,
    summary: e.objective,
    pageHref: e.pageHref ?? e.href,
    lumaUrl: e.lumaUrl || null,
    recordingHref: e.recordingHref,
    deckUrl: DECKS[e.date] ?? null,
  }));
  return buildCalendarItems({
    sessions,
    meetings,
    bookClub: BOOK_CLUB.meetings.map((m) => ({ id: m.id, chapter: m.chapter, startsAt: m.startsAt, durationMin: m.durationMin, featured: m.featured })),
    plan,
    deadlines: deadlinesFile.deadlines as DeadlineInput[],
    now: new Date(),
  });
}

/** Once per request. */
export const loadCalendarItems = cache(loadItems);

type TranscriptJson = { turns?: { t: number; speaker: string; text: string }[] };

/** Every transcript published on a session page: the 16 Nov meta-governance session and the listening sessions. */
export function publishedTranscripts(): SearchDoc[] {
  const docs: SearchDoc[] = [];
  const sessions = resolvedSessions();
  const meta = sessions.find((s) => s.occurrence.slug === 'meta-governance-2026-11-16');
  if (meta) {
    docs.push({
      slug: meta.occurrence.slug,
      title: meta.occurrence.meetingTitle,
      date: meta.occurrence.date,
      href: `/events/${meta.occurrence.slug}`,
      turns: (metaGovTranscript as TranscriptJson).turns ?? [],
    });
  }
  for (const s of sessions) {
    const rec = SESSION_RECORDS[s.occurrence.slug];
    if (!rec) continue;
    docs.push({
      slug: s.occurrence.slug,
      title: s.occurrence.meetingTitle,
      date: s.occurrence.date,
      href: `/events/${s.occurrence.slug}`,
      turns: (rec.transcript as unknown as TranscriptJson).turns ?? [],
    });
  }
  return docs;
}

/** Folded names of people whose /people introduction was taken down: left out of search. */
export async function searchExclusions(): Promise<Set<string>> {
  const all = await listIntroductions({ includeHidden: true }).catch(() => []);
  return new Set(all.filter((i) => i.hidden).map((i) => fold(i.name)));
}
