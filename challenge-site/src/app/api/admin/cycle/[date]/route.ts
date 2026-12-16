import { NextResponse } from 'next/server';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { currentCycleDate, loadDpCycle } from '@/lib/workflows/dp-cycle.server';

/**
 * Admin: one weekly cycle as a pipeline (/admin/cycle/<date>). Every step of src/data/workflows/dp-weekly-cycle.json
 * with its due time and what actually happened (site facts + run events from the jobs). `current` = this week.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(_request: Request, ctx: { params: Promise<{ date: string }> }) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const { date: raw } = await ctx.params;
  const date = raw === 'current' ? currentCycleDate() : raw;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ ok: false, message: 'Give the meeting date, yyyy-mm-dd.' }, { status: 400, headers: NO_STORE });
  }
  const cycle = await loadDpCycle(date);
  return NextResponse.json({ ok: true, ...cycle }, { headers: NO_STORE });
}
