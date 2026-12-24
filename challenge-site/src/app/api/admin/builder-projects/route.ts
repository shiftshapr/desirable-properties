import { NextResponse } from 'next/server';
import { listProjects, setProjectStatus } from '@/lib/builder-projects.server';
import { jsonError, requireDpAdmin } from '@/lib/dp-admin-api';

/** Admin: projects registered on /builders. PATCH { id, status } approves, declines or takes one back to review. */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const projects = await listProjects(new URL(request.url).searchParams.get('status') || undefined);
  return NextResponse.json({ ok: true, projects: projects ?? [], database: projects !== null }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PATCH(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.id !== 'string') return jsonError('Bad request.', 400, 'bad_json');
  const done = await setProjectStatus(body.id, String(body.status || ''), auth.email);
  if (done === null) return jsonError('Postgres is not configured.', 503, 'no_database');
  if (!done) return jsonError('Project not found or bad status.', 400, 'bad_request');
  return NextResponse.json({ ok: true });
}
