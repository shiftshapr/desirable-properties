import { NextResponse } from 'next/server';
import { mlOr400, passThrough, requireSteeringSession, steeringFetch, steeringPaths } from '@/lib/dp-steering-govhub.server';

/**
 * Add, change or clear the comment on a vote or approval this person already gave (owner, 29 Dec 2026). The decision
 * itself does not change. Body: { ml, proposal_id, note }.
 */
export async function POST(request: Request) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = mlOr400(String(body.ml || ''));
  if ('response' in parsed) return parsed.response;
  const id = String(body.proposal_id || '').trim();
  if (!/^[0-9a-f-]{8,40}$/i.test(id) || typeof body.note !== 'string') {
    return NextResponse.json({ error: 'proposal_id and note required' }, { status: 400 });
  }
  const note = body.note.trim().slice(0, 4000);
  return passThrough(
    await steeringFetch(steeringPaths.voteNote(parsed.ml, id), auth.idToken, { method: 'POST', body: JSON.stringify({ note }) }),
  );
}
