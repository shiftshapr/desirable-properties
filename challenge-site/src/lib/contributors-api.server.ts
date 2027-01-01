import 'server-only';
import { NextResponse } from 'next/server';
import { isJsonRequest, NO_STORE } from '@/lib/ack-request-access';
import { readSession, type HermesSession } from '@/lib/auth-session';
import { findContributor, NoDatabaseError, ownsPage } from '@/lib/contributors.server';

export const ok = (data: object = {}) => NextResponse.json({ ok: true, ...data }, { headers: NO_STORE });
export const fail = (status: number, error: string, message: string) =>
  NextResponse.json({ ok: false, error, message }, { status, headers: NO_STORE });

/** Errors every contributor route answers the same way. */
export async function guarded(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof NoDatabaseError) return fail(503, 'unavailable', 'This cannot be saved right now. Please try again later.');
    console.error('[contributors]', err instanceof Error ? err.message : err);
    return fail(500, 'failed', 'Something went wrong. Please try again.');
  }
}

export async function signedIn(slug: string): Promise<{ session: HermesSession } | { response: Response }> {
  if (!findContributor(slug)) return { response: fail(404, 'not_found', 'That contributor was not found.') };
  const session = await readSession();
  return session ? { session } : { response: fail(401, 'signed_out', 'Please sign in first.') };
}

export async function owner(slug: string): Promise<{ session: HermesSession } | { response: Response }> {
  const who = await signedIn(slug);
  if ('response' in who) return who;
  return (await ownsPage(slug, who.session)) ? who : { response: fail(403, 'not_yours', 'This page belongs to somebody else.') };
}

export async function readJson(request: Request, max = 20_000): Promise<Record<string, unknown> | null> {
  if (!isJsonRequest(request)) return null;
  const raw = await request.text().catch(() => '');
  if (!raw || raw.length > max) return null;
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}
