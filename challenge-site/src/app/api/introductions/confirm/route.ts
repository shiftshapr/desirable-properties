import { NextResponse } from 'next/server';
import { confirmIntroRequest } from '@/lib/introductions-store.server';

/**
 * The person pressed Confirm on /people/confirm (a form POST, so mail scanners that open links change nothing).
 * Applies their removal or correction, then shows the result.
 */
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const token = String(form?.get('token') || '').slice(0, 200);
  const result = await confirmIntroRequest(token);
  return NextResponse.redirect(new URL(`/people/confirm?done=${result}`, request.url), 303);
}
