import { NextResponse } from 'next/server';
import socialsFile from '@/data/estate-socials.json';
import { estateSocialsFor, type CanonAccount } from '@/lib/estate-social';
import { followPublicationForSite, SUBSTACK_PUBLICATIONS } from '@/lib/estate-substack';

/**
 * Public: the social accounts one estate site promotes, for the follow row (public/estate/follow-row.js).
 *   GET /api/estate/socials?site=bridgit.io → { ok, site, pub, socials: EstateSocial[] }
 * The same accounts, in the same order, as the "Follow us at" strip on the estate panel. Reads no feeds, so it answers
 * even when Substack is down.
 */
export const dynamic = 'force-dynamic';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: { ...CORS, 'Access-Control-Max-Age': '86400' } });
}

export async function GET(request: Request) {
  const site = (new URL(request.url).searchParams.get('site') || '').trim().toLowerCase();
  const pub = followPublicationForSite(site);
  if (!pub) {
    return NextResponse.json(
      { ok: false, error: 'unknown site' },
      { status: 404, headers: { ...CORS, 'Cache-Control': 'public, max-age=3600' } },
    );
  }
  const socials = estateSocialsFor({
    accounts: socialsFile.accounts as CanonAccount[],
    pub,
    substackHome: SUBSTACK_PUBLICATIONS[pub].url,
    site,
  });
  return NextResponse.json(
    { ok: true, site, pub, socials },
    { headers: { ...CORS, 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } },
  );
}
