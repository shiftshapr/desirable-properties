import { NextResponse } from 'next/server';
import { resolvedSessions } from '@/data/sessions/registry';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { reviewFeed } from '@/lib/sessions/review-feed';

/**
 * Public: each listening session's review state and times (src/lib/sessions/review-feed.ts). Read by the
 * review-open email job on box #2 every 15 minutes. Store-aware, computed per request, not cached.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  await primeSessionState();
  return NextResponse.json(
    { now: new Date().toISOString(), sessions: reviewFeed(resolvedSessions(), new Date()) },
    { headers: { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } },
  );
}
