import { NextResponse } from 'next/server';
import { readSession } from '@/lib/auth-session';
import { draftRefForWorkgroup, postProposalQuestion } from '@/lib/workgroup-review-govhub';

type RouteContext = { params: Promise<{ id: string }> };

/**
 * "Question this decision": anyone signed in may ask; whoever decides this DP's proposals answers. Gov Hub checks
 * both. Body: { proposalId, text, questionId? }; questionId makes the text an answer.
 */
export async function POST(request: Request, ctx: RouteContext) {
  const { id: workgroupId } = await ctx.params;
  const session = await readSession();
  if (!session?.userId || !session.idToken) {
    return NextResponse.json({ error: 'Sign in to ask a question.' }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { proposalId?: string; text?: string; questionId?: string };
  const proposalId = String(body.proposalId || '').trim();
  const text = String(body.text || '').trim();
  if (!workgroupId?.trim() || !proposalId || !text) {
    return NextResponse.json({ error: 'Write something first.' }, { status: 400 });
  }
  const draftRef = await draftRefForWorkgroup(workgroupId, session.idToken).catch(() => null);
  if (!draftRef) return NextResponse.json({ error: 'This workgroup has no linked Gov Hub draft' }, { status: 409 });
  const questionId = String(body.questionId || '').trim() || undefined;
  const result = await postProposalQuestion(draftRef, proposalId, session.idToken, text, questionId);
  return NextResponse.json(result.ok ? { question: result.question } : { error: result.error }, {
    status: result.ok ? 200 : result.status || 502,
  });
}
