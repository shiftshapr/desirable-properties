import { NextResponse } from 'next/server';
import { publicBase } from '@/lib/pads/pad-email.server';
import { MAIL_PREFS_PATH } from '@/lib/mail-prefs/mail-prefs-core';
import { changeMailPreference, emailForMailPrefToken } from '@/lib/mail-prefs/mail-prefs-store';

/**
 * RFC 8058 one-click unsubscribe (List-Unsubscribe-Post): a mail app POSTs here and the address leaves the active
 * DP list. A GET (a person, or a link scanner) only opens the page with the leave choice, so scanners can't leave
 * for anyone.
 */
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const t = new URL(request.url).searchParams.get('t') || '';
  const email = await emailForMailPrefToken(t).catch(() => null);
  if (!email) return new NextResponse('invalid token', { status: 404 });
  const r = await changeMailPreference(email, { action: 'leave' }, 'one_click').catch(() => ({ ok: false as const }));
  return new NextResponse(r.ok ? '' : 'error', { status: r.ok ? 200 : 503 });
}

export async function GET(request: Request) {
  const t = new URL(request.url).searchParams.get('t') || '';
  return NextResponse.redirect(`${publicBase()}${MAIL_PREFS_PATH}?t=${encodeURIComponent(t)}&leave=1`, 303);
}
