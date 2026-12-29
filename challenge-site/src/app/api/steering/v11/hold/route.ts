import { NextResponse } from 'next/server';
import { mlOr400, passThrough, requireSteeringSession, steeringFetch, steeringPaths } from '@/lib/dp-steering-govhub.server';
import { isLaterVersion } from '@/lib/v11-steering-core';

/**
 * Hold a proposal for a later version, or bring it back (owner, 29 Dec 2026). Gov Hub allows steering members only and
 * keeps the votes it had. POST { ml, proposal_id, version, note? }; DELETE { ml, proposal_id }.
 */
async function target(request: Request) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = mlOr400(String(body.ml || ''));
  if ('response' in parsed) return parsed;
  const id = String(body.proposal_id || '').trim();
  if (!/^[0-9a-f-]{8,40}$/i.test(id)) {
    return { response: NextResponse.json({ error: 'proposal_id required' }, { status: 400 }) };
  }
  return { idToken: auth.idToken, body, path: steeringPaths.futureVersion(parsed.ml, id) };
}

export async function POST(request: Request) {
  const t = await target(request);
  if ('response' in t) return t.response;
  const version = String(t.body.version || '').trim();
  if (!isLaterVersion(version)) {
    return NextResponse.json({ error: 'Name a later version, such as 1.2 or 2.0.' }, { status: 400 });
  }
  const note = String(t.body.note || '').trim().slice(0, 2000);
  return passThrough(await steeringFetch(t.path, t.idToken, { method: 'POST', body: JSON.stringify({ version, note }) }));
}

export async function DELETE(request: Request) {
  const t = await target(request);
  if ('response' in t) return t.response;
  return passThrough(await steeringFetch(t.path, t.idToken, { method: 'DELETE' }));
}
