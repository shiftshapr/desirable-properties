import { handleNotesGet, handleNotesPost } from '@/lib/meeting-notes/core';
import { activeNoteDeps } from '@/lib/meeting-notes/store.server';

/**
 * Notes to a session (see src/lib/meeting-notes/core.ts). Date: YYYY-MM-DD, or "next" for the session people can
 * send a note to now. Public read: box2's deck job reads it for the "Notes from the community" slide.
 */
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ date: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const { date } = await ctx.params;
  return handleNotesGet(request, date, await activeNoteDeps());
}

export async function POST(request: Request, ctx: Ctx) {
  const { date } = await ctx.params;
  return handleNotesPost(request, date, await activeNoteDeps());
}
