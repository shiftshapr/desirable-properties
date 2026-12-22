import { NextResponse } from 'next/server';
import { draftRefForWorkgroup, fetchProposalHistory } from '@/lib/workgroup-review-govhub';

type RouteContext = { params: Promise<{ id: string }> };

/** "More information" on the Review tab: ?proposal=<Gov Hub proposal id>. Public, like the proposals themselves. */
export async function GET(request: Request, ctx: RouteContext) {
  const { id: workgroupId } = await ctx.params;
  const proposalId = new URL(request.url).searchParams.get('proposal')?.trim() || '';
  if (!workgroupId?.trim() || !/^[0-9a-f-]{8,40}$/i.test(proposalId)) {
    return NextResponse.json({ error: 'proposal required' }, { status: 400 });
  }
  const draftRef = await draftRefForWorkgroup(workgroupId).catch(() => null);
  const history = draftRef ? await fetchProposalHistory(draftRef, proposalId).catch(() => null) : null;
  if (!history) return NextResponse.json({ error: 'Gov Hub did not answer. Try again in a moment.' }, { status: 502 });
  return NextResponse.json({ history }, { headers: { 'Cache-Control': 'no-store' } });
}
