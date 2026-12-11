import { NextResponse } from 'next/server';
import { getSessionVideo } from '@/lib/sessions/session-video-store.server';

/** Public, read-only: a session's meeting video ({ ok, video: null | { youtubeId, title } }), for box2's checks. */
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const video = await getSessionVideo(slug).catch(() => null);
  return NextResponse.json({ ok: true, video }, { headers: { 'Cache-Control': 'no-store' } });
}
