import { NextResponse } from 'next/server';
import { mlOr400, requireSteeringSession } from '@/lib/dp-steering-govhub.server';
import { reviseGovHubProposal } from '@/lib/workgroup-review-govhub';

const MAX_WORDING = 20_000;

/**
 * Reword a pending chapter item from the Version 1.1 to-do list (owner, 17 Dec 2026). Gov Hub files the new wording
 * with the reviser's approval and closes the original; steering members act as co-editors, so it allows any chapter item.
 * Body: { ml, proposal_id, proposed_text, note, original_text? }.
 */
export async function POST(request: Request) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = mlOr400(String(body.ml || ''));
  if ('response' in parsed) return parsed.response;
  const proposalId = String(body.proposal_id || '').trim();
  const proposedText = String(body.proposed_text || '').trim();
  // The passage in the current chapter it now applies to, when the one it named has been reworded.
  const originalText = String(body.original_text || '').trim().slice(0, MAX_WORDING) || undefined;
  const note = String(body.note || '').trim().slice(0, 4000);
  if (!/^[0-9a-f-]{8,40}$/i.test(proposalId) || !proposedText || !note) {
    return NextResponse.json({ error: 'proposal_id, the new wording and a note are required' }, { status: 400 });
  }
  // Refused, never cut: a shortened wording would replace the author's text.
  if (proposedText.length > MAX_WORDING) {
    return NextResponse.json({ error: `The wording is too long (${MAX_WORDING.toLocaleString('en-US')} characters at most).` }, { status: 400 });
  }
  const result = await reviseGovHubProposal(parsed.ml, proposalId, auth.idToken, { proposedText, originalText, note });
  return NextResponse.json(
    result.ok ? result.data : { ...result.data, error: result.error },
    { status: result.ok ? result.status || 200 : result.status || 502, headers: { 'Cache-Control': 'no-store' } },
  );
}
