import 'server-only';
import featuredFile from '@/data/estate-events.json';
import planSeed from '@/data/session-plan.json';
import { DP_ROUNDUP_EVENTS } from '@/lib/dp-roundups';
import { estateEvents, type EstateEvent, type FeaturedInput, type PlanInput } from '@/lib/estate-events';
import { listSessionPlan } from '@/lib/sessions/session-plan-store.server';

/** Gathers the estate panel's events (estate-events.ts). Each source failing leaves the rest standing. */

async function planRows(): Promise<PlanInput[]> {
  const live = await listSessionPlan().catch(() => null);
  if (live) return live.flatMap((r) => (r.date ? [{ date: r.date, subject: r.subject, status: r.status }] : []));
  return (planSeed.sessions ?? []).map((s) => ({ date: s.date, subject: s.subject, status: s.status }));
}

const MONDAYS = DP_ROUNDUP_EVENTS.filter((e) => e.kind !== 'launch').map((e) => ({
  date: e.date,
  title: e.meetingTitle || e.title,
  subtitle: e.meetingTitle ? e.objective : null,
  startsAt: e.startsAt,
  endsAt: e.endsAt,
  lumaUrl: e.lumaUrl,
  pageHref: e.pageHref,
}));

export async function upcomingEstateEvents(site: string | null, pub: string | null, now = new Date()): Promise<EstateEvent[]> {
  const plan = await planRows().catch(() => []);
  return estateEvents({
    mondays: MONDAYS,
    plan,
    featured: (featuredFile.events ?? []) as FeaturedInput[],
    now,
    site,
    pub,
  });
}
