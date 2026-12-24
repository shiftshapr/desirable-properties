import { NextResponse } from 'next/server';
import { readSession } from '@/lib/auth-session';
import { mlOr400 } from '@/lib/dp-steering-govhub.server';
import { buildChanges } from '@/lib/pads/proposal-pad-core';
import { currentStatuses, fetchDocProposals } from '@/lib/pads/proposal-pad.server';
import type { FullText } from '@/lib/v11-steering-core';

/**
 * One open proposal's whole text, for "Show more" and "Edit wording" on /steering (owner, 24 Dec 2026): Gov Hub's
 * list only sends the first 600 characters. Public, like the proposals. ?ml=, ?id=, and ?fresh=1 to skip the shared
 * two-minute copy; that asks Gov Hub for the whole chapter, so only signed-in people can.
 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const parsed = mlOr400(query.get('ml') || '');
  if ('response' in parsed) return parsed.response;
  const id = (query.get('id') || '').trim();
  if (!/^[0-9a-f-]{8,40}$/i.test(id)) return NextResponse.json({ error: 'A proposal id is required' }, { status: 400 });

  const signedIn = Boolean(await readSession());
  const fresh = signedIn && query.get('fresh') === '1';
  let list = fresh ? null : await fetchDocProposals(parsed.ml);
  let found = list?.find((p) => p.id === id);
  if (!found && signedIn) {
    const live = await currentStatuses(parsed.ml);
    if (live) {
      list = [...live.values()];
      found = live.get(id);
    }
  }
  if (!list) return NextResponse.json({ error: 'Gov Hub did not answer. Try again.' }, { status: 502 });
  if (!found) return NextResponse.json({ error: 'Could not find the full text. Open the pad to read it.' }, { status: 404 });
  const text: FullText = {
    proposedText: String(found.proposed_text || ''),
    rationale: String(found.rationale || ''),
    changes: buildChanges(found, []).map(({ mode, original, proposed }) => ({ mode, original, proposed })),
  };
  return NextResponse.json(text, { headers: { 'Cache-Control': 'no-store' } });
}
