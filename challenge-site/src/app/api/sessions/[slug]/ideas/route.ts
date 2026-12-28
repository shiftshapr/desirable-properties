import { handleIdeasGet, handleIdeasPost } from '@/lib/session-ideas/core';
import { activeIdeasDeps } from '@/lib/session-ideas/store.server';

/** A session's ideas, with notes and offers of help (src/lib/session-ideas/core.ts). Public to read. */
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  return handleIdeasGet(slug, await activeIdeasDeps());
}

export async function POST(request: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  return handleIdeasPost(request, slug, await activeIdeasDeps());
}
