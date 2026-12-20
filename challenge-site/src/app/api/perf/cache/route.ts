import { NextResponse } from 'next/server';
import { swrStats } from '@/lib/swr-cache';

export const dynamic = 'force-dynamic';

/**
 * How the in-memory caches of slow live reads (Gov Hub, Canopi) are doing on this server: per key, load times, how
 * many visits found nothing cached, and the age of the cached value. Per-user keys are only counted, never listed.
 * Read from the cloud through the box2 ops reader to see why a page is slow on production.
 */
export async function GET() {
  const all = swrStats();
  const isUser = (k: string) => k.startsWith('canopi-user:');
  const users = all.filter((s) => isUser(s.key));
  return NextResponse.json(
    {
      ok: true,
      uptimeS: Math.round(process.uptime()),
      keys: all.filter((s) => !isUser(s.key)).sort((a, b) => b.maxLoadMs - a.maxLoadMs),
      canopiUsers: {
        cached: users.length,
        coldWaits: users.reduce((n, s) => n + s.coldWaits, 0),
        cappedWaits: users.reduce((n, s) => n + s.cappedWaits, 0),
        maxLoadMs: users.reduce((n, s) => Math.max(n, s.maxLoadMs), 0),
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
