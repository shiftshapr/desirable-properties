import { NextResponse } from 'next/server';
import { mlOr400, requireSteeringSession } from '@/lib/dp-steering-govhub.server';
import { acceptGovHubProposal } from '@/lib/workgroup-review-govhub';

/**
 * Approve one proposal from the Version 1.1 to-do list (owner, 17 Dec 2026). Gov Hub decides what the approval is:
 * a co-editor approval, a steering member standing in for the missing second co-editor approval, or (where steering
 * decides) an accept vote. Body: { ml, proposal_id, note? }.
 */
export async function POST(request: Request) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = mlOr400(String(body.ml || ''));
  if ('response' in parsed) return parsed.response;
  const proposalId = String(body.proposal_id || '').trim();
  if (!/^[0-9a-f-]{8,40}$/i.test(proposalId)) {
    return NextResponse.json({ error: 'proposal_id required' }, { status: 400 });
  }
  const note = String(body.note || '').trim().slice(0, 4000) || undefined;
  const result = await acceptGovHubProposal(parsed.ml, proposalId, auth.idToken, note);
  return NextResponse.json(
    result.ok ? result.data : { ...result.data, error: result.error },
    { status: result.ok ? result.status || 200 : result.status || 502, headers: { 'Cache-Control': 'no-store' } },
  );
}
