import { NextResponse } from 'next/server';
import { isPubKey, publicationForSite } from '@/lib/estate-substack';
import { latestSubstackPost } from '@/lib/estate-substack.server';

/**
 * Public: the latest post of the Substack an estate site promotes (public/estate/substack-panel.js).
 *   GET /api/estate/substack?site=bridgit.io      → the site's publication (src/lib/estate-substack.ts)
 *   GET /api/estate/substack?pub=layers           → a publication by key (gometa | layers | livethestory | dia)
 * Feeds are read server-side and cached for 10 minutes per process; browsers and CDNs may keep a copy for 5.
 */
export const dynamic = 'force-dynamic';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: { ...CORS, 'Access-Control-Max-Age': '86400' } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const pubParam = params.get('pub');
  const pub = isPubKey(pubParam) ? pubParam : publicationForSite(params.get('site'));
  if (!pub) {
    return NextResponse.json(
      { ok: false, error: 'unknown site or publication' },
      { status: 404, headers: { ...CORS, 'Cache-Control': 'public, max-age=3600' } },
    );
  }
  const latest = await latestSubstackPost(pub);
  return NextResponse.json(latest, {
    status: latest.ok ? 200 : 503,
    headers: {
      ...CORS,
      'Cache-Control': latest.ok ? 'public, max-age=300, stale-while-revalidate=600' : 'no-store',
    },
  });
}
