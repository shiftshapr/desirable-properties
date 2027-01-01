import { timingSafeEqual } from 'crypto';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { fail, guarded, ok, readJson } from '@/lib/contributors-api.server';
import { readProfile } from '@/lib/contributors-core';
import { findContributor, importDraft, preparePhoto, setContactEmail } from '@/lib/contributors.server';
import { cleanContactEmail } from '@/lib/introductions-core';

/**
 * Put a private draft in front of a contributor (Authorization: Bearer <METAWEB_OPS_SECRET>, or a DP admin):
 *   { slug, source: "linkedin", profile?: {headline, bio, links...}, photoBase64?: "..." }
 * Nothing sent here is public: only the person sees it, and it appears on their page only when they publish it. It never
 * replaces something they wrote or published.
 *   { slug, contactEmail: "..." | "" }  the address that lets them take their page by signing in with it (never shown,
 *   and nothing is mailed to it)
 */
export const dynamic = 'force-dynamic';

function opsSecretOk(request: Request): boolean {
  const expected = process.env.METAWEB_OPS_SECRET?.trim() || process.env.CANOPI_DP_INTERNAL_SECRET?.trim() || '';
  const token = String(request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!expected || token.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export async function POST(request: Request) {
  return guarded(async () => {
    if (!opsSecretOk(request)) {
      const auth = await requireDpAdmin();
      if (!auth.ok) return auth.response;
    }
    const body = await readJson(request, 14_000_000);
    const slug = String(body?.slug ?? '');
    if (!body || !findContributor(slug)) return fail(400, 'bad_slug', 'Unknown contributor.');
    if (typeof body.contactEmail === 'string') {
      const email = body.contactEmail.trim() ? cleanContactEmail(body.contactEmail) : null;
      if (body.contactEmail.trim() && !email) return fail(400, 'bad_email', 'That is not an email address.');
      await setContactEmail(slug, email);
      return ok();
    }
    const read = body.profile === undefined ? null : readProfile(body.profile);
    if (read && !read.ok) return fail(400, 'bad_profile', read.message);
    const photo = typeof body.photoBase64 === 'string' ? await preparePhoto(Buffer.from(body.photoBase64, 'base64')) : undefined;
    if (photo === null) return fail(400, 'bad_image', 'The photo could not be read.');
    if (!read && !photo) return fail(400, 'empty', 'Send a profile or a photo.');
    const source = String(body.source || 'other').replace(/[^a-z]/gi, '').toLowerCase().slice(0, 20) || 'other';
    return ok({ saved: await importDraft(slug, source === 'own' ? 'other' : source, { profile: read?.profile, photo }) });
  });
}
