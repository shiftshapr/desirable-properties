import { NextResponse } from 'next/server';
import { clientIpFromHeaders } from '@/lib/ack-request';
import { readIntroRequest } from '@/lib/introductions-core';
import { createIntroRequest, introAddressKey, listIntroductions } from '@/lib/introductions-store.server';

/**
 * A person asks to correct or remove their introduction on /people. Nothing changes yet: a confirm link goes to the
 * address they registered with, or, if we have none, the request waits for an admin.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  const fail = (error: string, message: string, status = 400) =>
    NextResponse.json({ ok: false, error, message }, { status, headers: NO_STORE });
  const raw = await request.text().catch(() => '');
  if (raw.length > 10_000) return fail('too_large', 'That is too long to send.', 413);
  let body: unknown = {};
  try {
    body = JSON.parse(raw);
  } catch {
    return fail('bad_json', 'The form could not be read.');
  }
  const slugs = (await listIntroductions({ includeHidden: true })).map((e) => e.slug);
  const read = readIntroRequest(body, slugs);
  if (!read.ok) return fail(read.error, read.message);
  if (read.bot) return NextResponse.json({ ok: true }, { headers: NO_STORE });
  const result = await createIntroRequest(read.value, introAddressKey(clientIpFromHeaders(request.headers)));
  if (!result.ok) {
    return result.error === 'too_many'
      ? fail('too_many', 'Too many requests for now. Please try again in an hour.', 429)
      : fail('unavailable', 'Requests cannot be saved right now. Please try again later.', 503);
  }
  return NextResponse.json({ ok: true, confirmSent: result.confirmSent }, { headers: NO_STORE });
}
