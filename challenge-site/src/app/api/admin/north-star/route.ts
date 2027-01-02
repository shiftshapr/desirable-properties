import { NextResponse } from 'next/server';
import { listInterest, setInterestStatus } from '@/lib/north-star.server';
import { jsonError, requireDpAdmin } from '@/lib/dp-admin-api';

/** Admin: groups interested in the North Star workflows. PATCH { id, status } marks one contacted, closed or new. */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const interest = await listInterest(new URL(request.url).searchParams.get('status') || undefined);
  return NextResponse.json({ ok: true, interest: interest ?? [], database: interest !== null }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PATCH(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.id !== 'string') return jsonError('Bad request.', 400, 'bad_json');
  const done = await setInterestStatus(body.id, String(body.status || ''), auth.email);
  if (done === null) return jsonError('Postgres is not configured.', 503, 'no_database');
  if (!done) return jsonError('Response not found or bad status.', 400, 'bad_request');
  return NextResponse.json({ ok: true });
}
