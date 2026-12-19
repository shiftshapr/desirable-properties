import { NextResponse } from 'next/server';
import { upcomingEstateEvents } from '@/lib/estate-events.server';
import socialsFile from '@/data/estate-socials.json';
import { estateSocialsFor, type CanonAccount } from '@/lib/estate-social';
import { isPubKey, publicationForSite, SUBSTACK_PUBLICATIONS } from '@/lib/estate-substack';
import { latestSubstackPost } from '@/lib/estate-substack.server';

/**
 * Public: everything the estate panel (public/estate/substack-panel.js) shows for one site.
 *   GET /api/estate/panel?site=bridgit.io   → that site's publication, events and socials
 *   GET /api/estate/panel?pub=layers        → by publication key (gometa | layers | livethestory | dia)
 * { substack: <as /api/estate/substack>, events: EstateEvent[], socials: EstateSocial[] }
 * Paths in events (url, image) are on this server: prefix them with its origin.
 */
export const dynamic = 'force-dynamic';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: { ...CORS, 'Access-Control-Max-Age': '86400' } });
}

function hostOf(site: string | null): string | null {
  if (!site) return null;
  try {
    return new URL(site.includes('://') ? site : `https://${site}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const pubParam = params.get('pub');
  const site = hostOf(params.get('site'));
  const pub = isPubKey(pubParam) ? pubParam : publicationForSite(site);
  if (!pub) {
    return NextResponse.json(
      { ok: false, error: 'unknown site or publication' },
      { status: 404, headers: { ...CORS, 'Cache-Control': 'public, max-age=3600' } },
    );
  }
  const [substack, events] = await Promise.all([
    latestSubstackPost(pub).catch(() => null),
    upcomingEstateEvents(site, pub).catch(() => []),
  ]);
  const socials = estateSocialsFor({
    accounts: socialsFile.accounts as CanonAccount[],
    pub,
    substackHome: SUBSTACK_PUBLICATIONS[pub].url,
    site,
  });
  const ok = Boolean(substack?.ok || events.length);
  return NextResponse.json(
    { ok, pub, substack, events, socials },
    {
      status: ok ? 200 : 503,
      headers: { ...CORS, 'Cache-Control': ok ? 'public, max-age=300, stale-while-revalidate=600' : 'no-store' },
    },
  );
}
