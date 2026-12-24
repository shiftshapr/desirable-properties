import { NextResponse } from 'next/server';
import { clientIpFromHeaders } from '@/lib/ack-request';
import { readProjectRegistration } from '@/lib/builder-projects';
import { createProject, projectAddressKey } from '@/lib/builder-projects.server';
import { showBuildersPage } from '@/lib/v1-1-launch';

/** A builder registers a project on /builders. It waits in /admin and shows on the page once approved. */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  const fail = (error: string, message: string, status = 400) =>
    NextResponse.json({ ok: false, error, message }, { status, headers: NO_STORE });
  // Closed wherever the page itself is not up yet.
  if (!showBuildersPage(request.headers.get('host'))) return fail('not_found', 'Not found.', 404);
  const raw = await request.text().catch(() => '');
  if (raw.length > 10_000) return fail('too_large', 'That is too long to send.', 413);
  let body: unknown = {};
  try {
    body = JSON.parse(raw);
  } catch {
    return fail('bad_json', 'The form could not be read.');
  }
  const read = readProjectRegistration(body);
  if (!read.ok) return fail(read.error, read.message);
  if (read.bot) return NextResponse.json({ ok: true }, { headers: NO_STORE });
  const result = await createProject(read.value, projectAddressKey(clientIpFromHeaders(request.headers))).catch(
    () => ({ ok: false as const, error: 'no_database' as const }),
  );
  if (!result.ok) {
    return result.error === 'too_many'
      ? fail('too_many', 'Too many registrations for now. Please try again in an hour.', 429)
      : fail('unavailable', 'Projects can’t be saved right now. Please try again later.', 503);
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
