import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { checkWorkflowEvent, type WorkflowEvent } from '@/lib/workflows/cycle-core';
import { DP_WEEKLY_CYCLE, currentCycleDate, loadDpCycle } from '@/lib/workflows/dp-cycle.server';
import { saveWorkflowEvents } from '@/lib/workflows/workflow-events-store.server';

/**
 * A job reports what it did for one cycle of a workflow: POST { events: [{ cycle, step, status, at, detail }], source }
 * (or one event at the top level). Authorization: Bearer <METAWEB_OPS_SECRET> (box1/box2 jobs), or a DP admin.
 * status: ok | fail | skip | start. Posting the same event twice keeps it once, so a reporter may re-send everything.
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
  let by: string | null = null;
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
    by = auth.email;
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const list = Array.isArray(body?.events) ? (body!.events as unknown[]) : body ? [body] : [];
  if (!list.length || list.length > 500) {
    return NextResponse.json({ ok: false, problems: ['Send 1 to 500 events.'] }, { status: 400, headers: NO_STORE });
  }
  const source = (typeof body?.source === 'string' && body.source.trim().slice(0, 120)) || by || 'job';
  const events: WorkflowEvent[] = [];
  const problems: string[] = [];
  list.forEach((item, i) => {
    const c = checkWorkflowEvent(item, DP_WEEKLY_CYCLE);
    if (c.event) events.push({ ...c.event, source });
    else problems.push(...c.problems.map((p) => `#${i}: ${p}`));
  });
  if (problems.length) return NextResponse.json({ ok: false, problems }, { status: 400, headers: NO_STORE });
  const added = await saveWorkflowEvents(events);
  if (added === null) return NextResponse.json({ ok: false, message: 'The DP database is not configured.' }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ ok: true, received: events.length, added }, { headers: NO_STORE });
}

/**
 * GET ?cycle=yyyy-mm-dd (default: the current cycle): each step's evaluated status for the box2 missed-step alert
 * (22 Dec 2026). Same authorization as POST. Returns only what the alert needs, not the run events.
 */
export async function GET(request: Request) {
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
  }
  const asked = new URL(request.url).searchParams.get('cycle') || '';
  const cycle = /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : currentCycleDate();
  const data = await loadDpCycle(cycle);
  const steps = data.rows.map((r) => ({ id: r.id, label: r.label, runner: r.runner, job: r.job, dueAt: r.dueAt, status: r.status, doneAt: r.doneAt, detail: r.detail }));
  return NextResponse.json({ ok: true, cycle, now: data.now, steps, pageHref: data.session?.pageHref ?? null }, { headers: NO_STORE });
}
