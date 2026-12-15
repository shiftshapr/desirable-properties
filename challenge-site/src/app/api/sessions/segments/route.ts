import { handleSegmentsRange } from '@/lib/segments/segments-core';
import { segmentDeps } from '@/lib/segments/segments.server';

/** Lead a segment: every session from ?from to ?to with its segments and chip (src/lib/segments/segments-core.ts). */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleSegmentsRange(request, segmentDeps);
}
