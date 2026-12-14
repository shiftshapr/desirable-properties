import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { readOpsIntroInput } from '@/lib/introductions-core';
import { addIntroductionUpdate, listIntroductions, saveIntroduction } from '@/lib/introductions-store.server';

/**
 * Add a person's introduction, or an update someone shared, to /people. Called by box2's session-intros job after
 * each Monday session (Authorization: Bearer <METAWEB_OPS_SECRET>), or by a DP admin. Body: see readOpsIntroInput.
 * The job checks every quote against the speaker's own turns in the transcript before it posts.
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
  let by = 'box2 (session-intros job)';
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
    by = auth.email;
  }
  const body = await request.json().catch(() => null);
  const slugs = (await listIntroductions({ includeHidden: true })).map((e) => e.slug);
  const read = readOpsIntroInput(body, slugs);
  if (!read.ok) return NextResponse.json({ ok: false, problems: read.problems }, { status: 400, headers: NO_STORE });
  const saved = read.action === 'add' ? await saveIntroduction(read.entry, by) : await addIntroductionUpdate(read.slug, read.update, by);
  if (!saved) return NextResponse.json({ ok: false, message: 'The DP database is not configured.' }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ ok: true, entry: saved, pageHref: `/people#${saved.slug}` }, { headers: NO_STORE });
}
