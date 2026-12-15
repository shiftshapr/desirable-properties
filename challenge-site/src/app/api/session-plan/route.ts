import { NextResponse } from 'next/server';
import { listSessionPlan } from '@/lib/sessions/session-plan-store.server';

/** Public, read-only: the session plan (subjects and ideas), for box2's pre-close check and the session pages. */
export const dynamic = 'force-dynamic';

export async function GET() {
  const rows = await listSessionPlan().catch(() => null);
  if (!rows) return NextResponse.json({ ok: false, message: 'Session plan unavailable.' }, { status: 503 });
  return NextResponse.json(
    { ok: true, rows: rows.map(({ updatedBy: _by, ...r }) => r) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
