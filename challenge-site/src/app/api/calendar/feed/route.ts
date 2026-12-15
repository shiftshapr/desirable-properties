import { NextResponse } from 'next/server';
import { loadCalendarItems } from '@/lib/calendar/calendar.server';

/**
 * The DP calendar as a feed for Gov Hub's group calendar (interface-gov-hub docs/GROUP-CALENDAR.md; owner, 15 Dec
 * 2026: the calendar is a Gov Hub capability). Gov Hub pulls this, caches it and serves interfacehub.net/calendar/dp/.
 * Public data only: the same items /calendar shows. `endpoints` names this site's transcript search and shared posts,
 * which Gov Hub passes through until they move into Gov Hub too.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  const items = await loadCalendarItems();
  return NextResponse.json(
    {
      ok: true,
      version: 1,
      group: 'dp',
      title: 'Desirable Properties',
      site: 'https://desirableproperties.org',
      generatedAt: new Date().toISOString(),
      endpoints: { search: '/api/calendar/search', shares: '/api/calendar/shares' },
      items,
    },
    { headers: { 'Cache-Control': 'public, max-age=120', 'X-Robots-Tag': 'noindex' } },
  );
}
