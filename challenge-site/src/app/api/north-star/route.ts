import { NextResponse } from 'next/server';
import { clientIpFromHeaders } from '@/lib/ack-request';
import { readInterest } from '@/lib/north-star';
import { createInterest, interestAddressKey } from '@/lib/north-star.server';

/** A group says on /north-star that it is interested in the workflows. Listed in /admin?tab=north-star. */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  const fail = (error: string, message: string, status = 400) =>
    NextResponse.json({ ok: false, error, message }, { status, headers: NO_STORE });
  const raw = await request.text().catch(() => '');
  if (raw.length > 20_000) return fail('too_large', 'That is too long to send.', 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail('bad_json', 'The form could not be read.');
  }
  const read = readInterest(body);
  if (!read.ok) return fail(read.error, read.message);
  if (read.bot) return NextResponse.json({ ok: true }, { headers: NO_STORE });
  const result = await createInterest(read.value, interestAddressKey(clientIpFromHeaders(request.headers))).catch((err) => {
    console.error('[north-star] save failed', err);
    return { ok: false as const, error: 'no_database' as const };
  });
  if (!result.ok) {
    return result.error === 'too_many'
      ? fail('too_many', 'Too many responses for now. Please try again in an hour.', 429)
      : fail('unavailable', 'We can’t save this right now. Please try again later, or write to info@bridgit.io.', 503);
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
