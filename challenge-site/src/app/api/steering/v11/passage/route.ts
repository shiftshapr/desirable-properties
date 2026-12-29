import { NextResponse } from 'next/server';
import { mlOr400 } from '@/lib/dp-steering-govhub.server';
import { closestPassage } from '@/lib/v11-refit-core';
import { fetchDocProposals, fetchPassages } from '@/lib/pads/proposal-pad.server';

/**
 * For a proposal whose passage has been reworded: the passage it named, and the wording in the current chapter closest
 * to it (null when nothing is close). Public, like both texts. ?ml=, ?id=.
 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const parsed = mlOr400(query.get('ml') || '');
  if ('response' in parsed) return parsed.response;
  const id = query.get('id') || '';
  const [list, passages] = await Promise.all([fetchDocProposals(parsed.ml), fetchPassages(parsed.ml)]);
  if (!list) return NextResponse.json({ error: 'Gov Hub did not answer. Try again.' }, { status: 502 });
  const found = list.find((p) => p.id === id);
  if (!found) return NextResponse.json({ error: 'Proposal not found.' }, { status: 404 });
  const original = String(found.original_text || '');
  return NextResponse.json(
    { original, proposed: String(found.proposed_text || ''), closest: closestPassage(original, passages) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
