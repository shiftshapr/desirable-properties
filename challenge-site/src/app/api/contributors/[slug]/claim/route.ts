import { fail, guarded, ok, readJson, signedIn } from '@/lib/contributors-api.server';
import { CONTRIBUTOR_LIMITS } from '@/lib/contributors-core';
import { claimPage } from '@/lib/contributors.server';

/** "This is me": matched at once from the account's own credits or address, else kept for a check. No email is sent. */
export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return guarded(async () => {
    const who = await signedIn(slug);
    if ('response' in who) return who.response;
    const body = await readJson(request);
    if (!body) return fail(400, 'bad_request', 'The form could not be read.');
    const note = String(body.note ?? '').trim().slice(0, CONTRIBUTOR_LIMITS.note);
    return ok({ result: await claimPage(slug, who.session, note) });
  });
}
