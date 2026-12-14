import { NextResponse } from 'next/server';
import { listIntroductions } from '@/lib/introductions-store.server';

/** Public, read-only: the introductions on /people (box2's session-intros job reads it to match names). */
export const dynamic = 'force-dynamic';

export async function GET() {
  const entries = await listIntroductions();
  return NextResponse.json({ ok: true, entries }, { headers: { 'Cache-Control': 'no-store' } });
}
