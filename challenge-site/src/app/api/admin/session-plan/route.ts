import { NextResponse } from 'next/server';
import { readSession } from '@/lib/auth-session';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { checkPlanInput } from '@/lib/sessions/session-plan-core';
import { deleteSessionPlanRow, listSessionPlan, saveSessionPlanRow } from '@/lib/sessions/session-plan-store.server';

/** Admin: the session plan (/admin → Events → Session plan). GET lists, POST saves one row, DELETE ?id= removes one. */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET() {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const rows = await listSessionPlan();
  if (!rows) return NextResponse.json({ ok: false, message: 'The DP database is not configured.' }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ ok: true, rows }, { headers: NO_STORE });
}

export async function POST(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const checked = checkPlanInput(await request.json().catch(() => null));
  if (!checked.ok) return NextResponse.json(checked, { status: 400, headers: NO_STORE });
  const session = await readSession().catch(() => null);
  const by = session?.displayName || session?.username || auth.email;
  const result = await saveSessionPlanRow(checked.value, by);
  return NextResponse.json(result, { status: result.ok ? 200 : 409, headers: NO_STORE });
}

export async function DELETE(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!id) return NextResponse.json({ ok: false, message: 'id is required' }, { status: 400, headers: NO_STORE });
  const ok = await deleteSessionPlanRow(id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404, headers: NO_STORE });
}
