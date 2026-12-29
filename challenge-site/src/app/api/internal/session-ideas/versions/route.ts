import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import dpFile from '@/data/desirable-properties.json';
import { SESSION_RECORDS } from '@/data/sessions/records';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { noteFailedTry, openMadePads, saveVersion, versionQueue } from '@/lib/session-ideas/store.server';
import { readVersion } from '@/lib/session-ideas/versions';
import { previewAllowed } from '@/lib/sessions/session-phases';

/**
 * box2's first-versions job (ops/session-ideas/first_versions.py), with Authorization: Bearer <METAWEB_OPS_SECRET>, or a
 * DP admin.
 * GET: opens the pads that are made and still closed, then lists what waits, with public background to write from.
 * POST { session, idea, version }: keeps the first version and opens its pad.
 * POST { session, idea, failed }: a try that did not work, and why.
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

const origin = (request: Request) =>
  previewAllowed(request.headers.get('host') || '') ? 'https://staging.desirableproperties.org' : 'https://desirableproperties.org';

/** What the site already says in public about the properties and past sessions. */
function background(): string {
  const properties = dpFile.desirable_properties.map((p) => `- ${p.id}: ${p.name}`).join('\n');
  const sessions = Object.values(SESSION_RECORDS)
    .map((e) => `## Session of ${e.record.date}\n${e.record.summary.map((x) => `- ${x}`).join('\n')}\nDecided: ${e.record.decided.join(' ') || 'nothing'}`)
    .join('\n\n');
  return `# The Desirable Properties\n${properties}\n\n# Past sessions, as summarized on their pages\n${sessions}`;
}

export async function GET(request: Request) {
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
  }
  const pads = await openMadePads(origin(request));
  const queue = await versionQueue(new Date());
  // Everybody who ever spoke, so the job can refuse a version that names one of them.
  const people = [...new Set(Object.values(SESSION_RECORDS).flatMap((e) => e.record.speakers.map((n) => n.replace(/\s*\(.*$/, ''))))];
  return NextResponse.json({ ok: true, ...pads, queue, ...(queue.length ? { background: background(), people } : {}) }, { headers: NO_STORE });
}

export async function POST(request: Request) {
  if (!opsSecretOk(request)) {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
  }
  const b = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const session = String(b.session || '');
  const idea = String(b.idea || '');
  const refuse = (problems: string[], status: number) => NextResponse.json({ ok: false, problems }, { status, headers: NO_STORE });
  if (typeof b.failed === 'string') {
    await noteFailedTry(session, idea, b.failed);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  const read = readVersion(b.version);
  if (!read.ok) return refuse(read.problems, 400);
  const saved = await saveVersion(session, idea, read.version);
  if (!saved.ok) return refuse([saved.code], saved.code === 'no_database' ? 503 : 409);
  return NextResponse.json({ ok: true, ...(await openMadePads(origin(request))) }, { headers: NO_STORE });
}
