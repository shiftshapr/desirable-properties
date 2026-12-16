import { NextResponse } from 'next/server';
import { loadShares } from '@/lib/calendar/shares.server';

/** Substack and social posts the estate sent, for /calendar's day modal ("Shared this day"). Public links only. */
export const dynamic = 'force-dynamic';

export async function GET() {
  const shares = await loadShares();
  return NextResponse.json({ ok: true, shares }, { headers: { 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' } });
}
