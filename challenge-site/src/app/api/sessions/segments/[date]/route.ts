import { handleSegmentsGet, handleSegmentsPost } from '@/lib/segments/segments-core';
import { segmentDeps } from '@/lib/segments/segments.server';

/** Lead a segment of one session: read (public; hosts get the requests) and sign up / step back / host actions. */
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ date: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const { date } = await ctx.params;
  return handleSegmentsGet(date, segmentDeps);
}

export async function POST(request: Request, ctx: Ctx) {
  const { date } = await ctx.params;
  return handleSegmentsPost(request, date, segmentDeps);
}
