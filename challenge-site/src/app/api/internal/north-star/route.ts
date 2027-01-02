import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { listInterest } from '@/lib/north-star.server';

/**
 * How many North Star responses nobody has answered yet, for box2's daily check (ops/north-star-check), with
 * Authorization: Bearer <METAWEB_OPS_SECRET>, or a DP admin. Counts and times only: names and emails stay in the admin.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'no-store' };

function opsSecretOk(request: Request): boolean {
  const expected = process.env.METAWEB_OPS_SECRET?.trim() || process.env.CANOPI_DP_INTERNAL_SECRET?.trim() || '';
  if (!expected) return false;
  const token = Buffer.from(String(request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim());
  const wanted = Buffer.from(expected);
  return token.length === wanted.length && timingSafeEqual(token, wanted);
}

export async function GET(request: Request) {
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
  }
  const rows = await listInterest('new').catch(() => null);
  if (!rows) return NextResponse.json({ ok: false, error: 'no_database' }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ ok: true, waiting: rows.length, received: rows.map((r) => r.createdAt) }, { headers: NO_STORE });
}
