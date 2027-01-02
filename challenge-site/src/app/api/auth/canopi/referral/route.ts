import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ARRIVAL_COOKIE, decodeArrival } from '@/lib/attribution/attribution-core';

/** GET: whose link this browser came by, for the Canopi sidebar's own sign-up (CanopiWebEmbed). Empty when nobody's. */
export const dynamic = 'force-dynamic';

export async function GET() {
  const a = decodeArrival((await cookies()).get(ARRIVAL_COOKIE)?.value);
  return NextResponse.json(
    { ...(a?.rt ? { refToken: a.rt } : {}), ...(a?.rr ? { ref: a.rr } : {}) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
