import { NextResponse } from 'next/server';
import { describePreference, isPaused, type MailPrefChange } from '@/lib/mail-prefs/mail-prefs-core';
import { changeMailPreference, emailForMailPrefToken, getMailPreference } from '@/lib/mail-prefs/mail-prefs-store';

/**
 * DP mailing-list preferences behind the "Manage preferences" / "Leave the active DP list" links in every DP email.
 * The token in the link is the only credential (no sign-in). GET reads, POST changes one thing.
 */
export const dynamic = 'force-dynamic';

function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  return `${user.slice(0, 1)}${'•'.repeat(Math.max(2, Math.min(6, user.length - 1)))}@${domain}`;
}

function bad(error: string, status = 400) {
  return NextResponse.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function view(email: string) {
  const pref = await getMailPreference(email);
  if (!pref) return bad('invalid_token', 404);
  return NextResponse.json(
    { ok: true, email: maskEmail(email), preference: pref, status: describePreference(pref), paused: isPaused(pref) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function GET(request: Request) {
  const t = new URL(request.url).searchParams.get('t') || '';
  const email = await emailForMailPrefToken(t).catch(() => null);
  if (!email) return bad('invalid_token', 404);
  try {
    return await view(email);
  } catch {
    return bad('database_unavailable', 503);
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return bad('invalid_body');
  const email = await emailForMailPrefToken(String(body.t || '')).catch(() => null);
  if (!email) return bad('invalid_token', 404);
  const action = String(body.action || 'set');
  let change: MailPrefChange;
  if (action === 'set') change = { action, level: body.level, coeditor: body.coeditor, bookClub: body.bookClub, reason: body.reason };
  else if (action === 'leave' || action === 'pause') change = { action, reason: body.reason };
  else if (action === 'resume' || action === 'rejoin') change = { action };
  else return bad('invalid_action');
  try {
    const r = await changeMailPreference(email, change, 'preferences_page');
    if (!r.ok) return bad(r.error);
    return await view(email);
  } catch {
    return bad('database_unavailable', 503);
  }
}
