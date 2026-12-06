import { NextResponse } from 'next/server';
import { proxyGovHubJson } from '@/lib/govhub-proxy';
import { proposerPadApiPath } from '@/lib/pads/proposer-pad-core';

/**
 * Proposer pads: forwards the signed-in member's read and actions to Gov Hub (routes/proposer_pads_api.py) with their
 * own session. Only the pad's own actions are forwarded (proposerPadApiPath); Gov Hub decides who may do what.
 */
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string; path?: string[] }> };

const notFound = () => NextResponse.json({ error: 'Not found', code: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });

export async function GET(_request: Request, ctx: Ctx) {
  const { slug, path } = await ctx.params;
  const target = proposerPadApiPath(slug, path || [], 'GET');
  if (!target) return notFound();
  return proxyGovHubJson(target);
}

export async function POST(request: Request, ctx: Ctx) {
  const { slug, path } = await ctx.params;
  const target = proposerPadApiPath(slug, path || [], 'POST');
  if (!target) return notFound();
  const body = await request.json().catch(() => ({}));
  return proxyGovHubJson(target, { method: 'POST', body: body && typeof body === 'object' ? body : {} });
}
