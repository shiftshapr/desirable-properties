import { NextResponse } from 'next/server';
import { orgHideList } from '@/lib/admin-panel-data.server';
import { requireDpAdmin } from '@/lib/dp-admin-api';

/** Data behind the invite list's "Hide org/non-person addresses" filter. Site admins only. */
export async function GET() {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;

  return NextResponse.json(
    { ok: true, orgHides: orgHideList() },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
