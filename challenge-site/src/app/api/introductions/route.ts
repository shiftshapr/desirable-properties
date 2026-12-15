import { NextResponse } from 'next/server';
import { listIntroductions, listNewcomerNotes } from '@/lib/introductions-store.server';

/** Public, read-only: the introductions on /people (box2's session-intros job reads it to match names). */
export const dynamic = 'force-dynamic';

export async function GET() {
  const [entries, newcomerNotes] = await Promise.all([listIntroductions(), listNewcomerNotes()]);
  return NextResponse.json({ ok: true, entries, newcomerNotes }, { headers: { 'Cache-Control': 'no-store' } });
}
