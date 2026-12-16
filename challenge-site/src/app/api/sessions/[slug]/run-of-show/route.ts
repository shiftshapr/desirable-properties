import { DATE_RE, handleRunOfShow } from '@/lib/segments/segments-core';
import { segmentDeps } from '@/lib/segments/segments.server';

/**
 * Run of show for one session date (YYYY-MM-DD): host, then each part in order with its start time, minutes, who
 * runs it (Deepi) or its co-leads. Public, names only. Read by Deepi on box1 for the welcome, timekeeping and closing.
 */
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  if (!DATE_RE.test(slug)) return Response.json({ ok: false, error: 'Use a date: /api/sessions/YYYY-MM-DD/run-of-show' }, { status: 404 });
  return handleRunOfShow(slug, segmentDeps);
}
