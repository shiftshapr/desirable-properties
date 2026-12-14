import { NextResponse } from 'next/server';
import { jsonError, requireDpAdmin } from '@/lib/dp-admin-api';
import { INTRO_LIMITS, hasEmail } from '@/lib/introductions-core';
import {
  getIntroduction,
  listIntroRequests,
  listIntroductions,
  saveIntroduction,
  setIntroRequestStatus,
} from '@/lib/introductions-store.server';

/** Admin: every introduction (hidden ones too) and the correction/removal requests from /people. */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const status = new URL(request.url).searchParams.get('status') || undefined;
  const [entries, requests] = await Promise.all([listIntroductions({ includeHidden: true }), listIntroRequests(status)]);
  return NextResponse.json({ ok: true, entries, requests: requests ?? [], database: requests !== null });
}

/** PATCH { slug, intro?, place?, hidden? } edits an entry; PATCH { requestId, status } marks a request. */
export async function PATCH(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonError('Bad request.', 400, 'bad_json');
  if (typeof body.requestId === 'string') {
    const done = await setIntroRequestStatus(body.requestId, String(body.status || ''), auth.email);
    if (done === null) return jsonError('Postgres is not configured.', 503, 'no_database');
    if (!done) return jsonError('Request not found or bad status.', 400, 'bad_request');
    return NextResponse.json({ ok: true });
  }
  const current = await getIntroduction(String(body.slug || ''));
  if (!current) return jsonError('Unknown introduction.', 404, 'not_found');
  const next = { ...current };
  if (typeof body.intro === 'string') next.intro = body.intro.trim().slice(0, INTRO_LIMITS.intro);
  if (typeof body.place === 'string') next.place = body.place.trim().slice(0, INTRO_LIMITS.place);
  if (typeof body.hidden === 'boolean') next.hidden = body.hidden;
  if (!next.intro) return jsonError('The introduction cannot be empty.', 400, 'empty');
  if (hasEmail(next.intro) || hasEmail(next.place)) return jsonError('No email addresses on the page.', 400, 'email');
  const saved = await saveIntroduction(next, auth.email);
  if (!saved) return jsonError('Postgres is not configured.', 503, 'no_database');
  return NextResponse.json({ ok: true, entry: saved });
}
