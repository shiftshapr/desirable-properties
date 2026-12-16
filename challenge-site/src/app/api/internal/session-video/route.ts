import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { SESSION_ENTRIES } from '@/data/sessions/registry';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { checkVideoInput } from '@/lib/sessions/session-video-core';
import { removeSessionVideo, saveSessionVideo } from '@/lib/sessions/session-video-store.server';

/**
 * Record a session's meeting video: POST { slug, youtube: "<id or link>", title? }. Called by box2 after it posts the
 * recording on YouTube (Authorization: Bearer <METAWEB_OPS_SECRET>), or by a DP admin. The session page follows at once.
 * DELETE { slug } takes the video off the page (privacy policy: removal within 7 days of a valid request).
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'no-store' };

function opsSecretOk(request: Request): boolean {
  const expected = process.env.METAWEB_OPS_SECRET?.trim() || process.env.CANOPI_DP_INTERNAL_SECRET?.trim() || '';
  if (!expected) return false;
  const token = String(request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token || token.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export async function POST(request: Request) {
  let by = 'box2 (session video job)';
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
    by = auth.email;
  }
  const body = await request.json().catch(() => null);
  const check = checkVideoInput(body, SESSION_ENTRIES.map((e) => e.occurrence.slug));
  if (check.problems.length) return NextResponse.json({ ok: false, problems: check.problems }, { status: 400, headers: NO_STORE });
  const video = await saveSessionVideo(check.slug!, check.youtubeId!, check.title ?? null, by);
  if (!video) return NextResponse.json({ ok: false, message: 'The DP database is not configured.' }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ ok: true, video, pageHref: `/events/${video.slug}` }, { headers: NO_STORE });
}

export async function DELETE(request: Request) {
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
  }
  const body = (await request.json().catch(() => null)) as { slug?: unknown } | null;
  const slug = typeof body?.slug === 'string' ? body.slug.trim() : '';
  if (!SESSION_ENTRIES.some((e) => e.occurrence.slug === slug)) {
    return NextResponse.json({ ok: false, problems: ['Unknown session slug.'] }, { status: 400, headers: NO_STORE });
  }
  const removed = await removeSessionVideo(slug);
  if (removed === null) return NextResponse.json({ ok: false, message: 'The DP database is not configured.' }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ ok: true, removed, slug }, { headers: NO_STORE });
}
