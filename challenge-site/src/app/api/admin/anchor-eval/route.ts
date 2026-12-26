import { NextResponse } from 'next/server';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { anchorEvalStatus, runAnchorEvalForWorkgroup } from '@/lib/anchor-eval.server';
import { reviewClaudeConfigured } from '@/lib/review-claude.server';

export const maxDuration = 800;

/** Per-DP progress of the one-time anchor evaluation. */
export async function GET() {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  return NextResponse.json({ ok: true, enabled: reviewClaudeConfigured({ email: auth.email }), dps: await anchorEvalStatus() });
}

/** Evaluate one DP's pending proposals that have no current evaluation. */
export async function POST(request: Request) {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  if (!reviewClaudeConfigured({ email: auth.email })) {
    return NextResponse.json({ error: 'Claude is not set up on this server for your account (REVIEW_PLAN_BATON or REVIEW_ANTHROPIC_API_KEY).' }, { status: 503 });
  }
  const body = (await request.json().catch(() => ({}))) as { workgroupId?: string };
  const workgroupId = String(body.workgroupId || '').trim();
  if (!workgroupId) return NextResponse.json({ error: 'workgroupId required' }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, ...(await runAnchorEvalForWorkgroup(workgroupId, { caller: { email: auth.email } })) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Evaluation failed' }, { status: 500 });
  }
}
