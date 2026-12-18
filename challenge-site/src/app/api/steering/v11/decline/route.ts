import { NextResponse } from 'next/server';
import { mlOr400, requireSteeringSession } from '@/lib/dp-steering-govhub.server';
import { declineGovHubProposal } from '@/lib/workgroup-review-govhub';

/**
 * Decline a pending chapter proposal from the Version 1.1 to-do list. Steering members have taken on the co-editor
 * role (owner, 17 Dec 2026), so Gov Hub lets them decline; the note is shown to the author.
 * Body: { ml, proposal_id, note }.
 */
export async function POST(request: Request) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = mlOr400(String(body.ml || ''));
  if ('response' in parsed) return parsed.response;
  const proposalId = String(body.proposal_id || '').trim();
  const note = String(body.note || '').trim().slice(0, 4000);
  if (!/^[0-9a-f-]{8,40}$/i.test(proposalId) || !note) {
    return NextResponse.json({ error: 'proposal_id and a note for the author are required' }, { status: 400 });
  }
  const result = await declineGovHubProposal(parsed.ml, proposalId, auth.idToken, note);
  return NextResponse.json(
    result.ok ? result.data : { ...result.data, error: result.error },
    { status: result.ok ? result.status || 200 : result.status || 502, headers: { 'Cache-Control': 'no-store' } },
  );
}
