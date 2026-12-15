import { NextResponse } from 'next/server';
import { proxyGovHubJson } from '@/lib/govhub-proxy';
import { ideaPadApiPath } from '@/lib/pads/idea-pad-core';

/**
 * Idea pads: forwards reads and actions to Gov Hub (routes/pads_api.py, …/idea/<section>/) with the member's own
 * session. Only the pad's own actions are forwarded (ideaPadApiPath); Gov Hub decides who may do what. A private pad
 * is 404 to anyone it is not open to.
 */
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string; path?: string[] }> };

const notFound = () => NextResponse.json({ error: 'Not found', code: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });

export async function GET(_request: Request, ctx: Ctx) {
  const { slug, path } = await ctx.params;
  const parts = path || [];
  const target = ideaPadApiPath(slug, parts, 'GET');
  if (!target) return notFound();
  const res = await proxyGovHubJson(target, { requireAuth: parts[0] === 'me' });
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
}

export async function POST(request: Request, ctx: Ctx) {
  const { slug, path } = await ctx.params;
  const target = ideaPadApiPath(slug, path || [], 'POST');
  if (!target) return notFound();
  const body = await request.json().catch(() => ({}));
  return proxyGovHubJson(target, { method: 'POST', body: body && typeof body === 'object' ? body : {} });
}
