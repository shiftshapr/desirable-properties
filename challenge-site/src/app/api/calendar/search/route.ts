import { NextResponse } from 'next/server';
import { publishedTranscripts, searchExclusions } from '@/lib/calendar/calendar.server';
import { SEARCH_LIMITS, searchTranscripts, speakerList } from '@/lib/calendar/transcript-search-core';

/**
 * Public transcript search for /calendar: GET ?q=words&speaker=Name. Published session transcripts only; email
 * addresses, links and phone numbers are scrubbed; people whose introduction was taken down at their request are
 * left out (transcript-search-core.ts). GET with neither returns just the speaker list.
 */
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') ?? '').slice(0, SEARCH_LIMITS.query);
  const speaker = (url.searchParams.get('speaker') ?? '').slice(0, SEARCH_LIMITS.query);
  const docs = publishedTranscripts();
  const excluded = await searchExclusions();
  const result = searchTranscripts(docs, { q, speaker, excluded });
  return NextResponse.json(
    { ok: true, ...result, speakers: speakerList(docs, excluded), sessions: docs.length },
    { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
  );
}
