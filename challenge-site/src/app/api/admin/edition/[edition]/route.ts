import { editionRunResponse } from '@/lib/workflows/edition-run.server';

/** Admin: one edition's run of Gov Hub's book edition workflow (/admin/edition/<edition>); `current` = in progress. */
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ edition: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  return editionRunResponse((await ctx.params).edition);
}

/** {step, status, detail?, at?} records an event; {date, at} plans one of the run's dates (at: null takes it away). */
export async function POST(request: Request, ctx: Ctx) {
  const b = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  return editionRunResponse(
    (await ctx.params).edition,
    'date' in b
      ? { to: 'dates', body: { name: b.date, at: b.at ?? null } }
      : { to: 'events', body: { step: b.step, status: b.status, detail: b.detail, at: b.at, source: 'DP site admin' } },
  );
}
