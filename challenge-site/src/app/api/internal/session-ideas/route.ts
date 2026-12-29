import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { readIdeas } from '@/lib/session-ideas/core';
import { earlierIdeas, saveIdeas } from '@/lib/session-ideas/store.server';

/**
 * box2's session-ideas job (ops/session-ideas), with Authorization: Bearer <METAWEB_OPS_SECRET>, or a DP admin.
 * GET: every idea so far, so the job knows what was raised before and what was taken back.
 * POST { session, ideas }: replaces that session's sorted ideas. Notes, holds and people's own choices are kept.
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

export async function GET(request: Request) {
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
  }
  return NextResponse.json({ ok: true, ideas: await earlierIdeas() }, { headers: NO_STORE });
}

export async function POST(request: Request) {
  let by = 'box2 (session-ideas job)';
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
    by = auth.email;
  }
  const read = readIdeas(await request.json().catch(() => null));
  if (!read.ok) return NextResponse.json({ ok: false, problems: read.problems }, { status: 400, headers: NO_STORE });
  const saved = await saveIdeas(read.session, read.ideas, by);
  if (!saved) return NextResponse.json({ ok: false, message: 'The DP database is not configured.' }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ ok: true, session: read.session, ideas: read.ideas.length, pageHref: `/events/${read.session}#ideas` }, { headers: NO_STORE });
}
