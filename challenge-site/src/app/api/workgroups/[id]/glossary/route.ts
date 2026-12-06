import { NextResponse } from 'next/server';
import { readSession } from '@/lib/auth-session';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import {
  GLOSSARY_HEADING,
  GLOSSARY_PATCH_MODE,
  glossaryPassageError,
  glossaryTermsFromPassages,
  type GlossaryResponse,
} from '@/lib/dp-glossary';
import { draftRefForWorkgroup, fetchChapterPassages } from '@/lib/workgroup-review-govhub';

type RouteContext = { params: Promise<{ id: string }> };


/** The chapter's Glossary section as it stands in the next revision draft (public, like the chapter). */
export async function GET(_request: Request, ctx: RouteContext) {
  const { id: workgroupId } = await ctx.params;
  const draftRef = workgroupId?.trim() ? await draftRefForWorkgroup(workgroupId) : null;
  if (!draftRef) {
    return NextResponse.json({ error: 'This workgroup has no linked Gov Hub draft' }, { status: 409 });
  }
  try {
    const payload: GlossaryResponse = { terms: glossaryTermsFromPassages(await fetchChapterPassages(draftRef)) };
    return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Glossary unavailable' }, { status: 502 });
  }
}

/**
 * Propose one glossary change as the signed-in member: add a term (original is omitted), reword one
 * (original = its current passage) or remove one (original set, passage empty). Gov Hub checks
 * who may propose and files it as a glossary_term proposal.
 */
export async function POST(request: Request, ctx: RouteContext) {
  const { id: workgroupId } = await ctx.params;
  const session = await readSession();
  if (!session?.userId || !session.idToken) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }
  let body: { original?: string; passage?: string; rationale?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }
  const original = String(body.original || '').trim() || GLOSSARY_HEADING;
  const passage = String(body.passage || '').trim();
  const removing = original !== GLOSSARY_HEADING && !passage;
  if (!removing) {
    const problem = glossaryPassageError(passage);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }
  const draftRef = await draftRefForWorkgroup(workgroupId, session.idToken);
  if (!draftRef) {
    return NextResponse.json({ error: 'This workgroup has no linked Gov Hub draft' }, { status: 409 });
  }
  const res = await fetch(`${GOVHUB_PUBLIC_BASE_URL}/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${session.idToken}` },
    body: JSON.stringify({
      original_text: original,
      proposed_text: passage,
      patch_mode: GLOSSARY_PATCH_MODE,
      rationale: String(body.rationale || '').trim().slice(0, 4000) || undefined,
    }),
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    return NextResponse.json({ error: String(data.error || `Gov Hub ${res.status}`) }, { status: res.status });
  }
  return NextResponse.json({ ok: true, proposal: data.proposal || null });
}
